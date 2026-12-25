import { randomBytes, createHash } from 'node:crypto'
import { createRemoteJWKSet, jwtVerify } from 'jose'

export const issuer = 'https://auth.openai.com'
export const resource = 'https://api.openai.com/v1'
const keys = createRemoteJWKSet(new URL(issuer + '/.well-known/jwks.json'), { timeoutDuration: 15000 })
const scope = 'openid profile email offline_access resource.invoke chatgpt.tokens.use.direct'
const random = () => randomBytes(32).toString('base64url')
const validId = (v) =>
  typeof v === 'string' && /^[A-Za-z0-9._-]{5,200}$/.test(v) && v !== 'dynamic_agent_client'
export const validHost = (v) =>
  typeof v === 'string' &&
  /^urn:uuid:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(v)

export class PlanFault extends Error {
  constructor(code, status = 503) {
    super(code)
    this.code = code
    this.status = status
  }
}
function ensure(value) {
  if (!value) throw new PlanFault('authorization_invalid')
}
export function attempt({ host, redirect, prior, name }) {
  ensure(validHost(host) && /^http:\/\/127\.0\.0\.1:\d+\/auth\/callback$/.test(redirect))
  if (prior) ensure(validId(prior.client_id) && prior.subject)
  const state = random(),
    nonce = random(),
    verifier = random()
  const args = new URLSearchParams({
    client_id: prior?.client_id || 'dynamic_agent_client',
    ...(!prior ? { agent_name_hint: name } : { prompt: 'consent' }),
    ext_agent_host_id: host,
    response_type: 'code',
    redirect_uri: redirect,
    scope,
    resource,
    state,
    nonce,
    code_challenge_method: 'S256',
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
  })
  return {
    redirect,
    state,
    nonce,
    verifier,
    prior,
    host,
    expires: Date.now() + 12 * 60_000,
    url: issuer + '/api/accounts/authorize?' + args.toString(),
  }
}
async function tokens(form, request) {
  const res = await request(issuer + '/api/accounts/oauth/token', {
    method: 'POST',
    redirect: 'error',
    body: new URLSearchParams({ ...form, resource }),
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    signal: AbortSignal.timeout(25000),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok)
    throw new PlanFault(
      ['invalid_grant', 'invalid_client'].includes(data.error)
        ? 'reconnect'
        : 'authorization_unavailable',
    )
  return data
}
function normalize(data, client, prior) {
  const scopes = typeof data.scope === 'string' ? data.scope.split(/\s+/) : prior?.scopes || []
  if (!scopes.includes('chatgpt.tokens.use.direct') || !scopes.includes('resource.invoke'))
    throw new PlanFault('permission_missing')
  ensure(
    validId(client) &&
      typeof data.access_token === 'string' &&
      data.access_token.length > 16 &&
      typeof data.refresh_token === 'string' &&
      data.refresh_token.length > 16 &&
      data.token_type?.toLowerCase() === 'bearer' &&
      Number.isFinite(data.expires_in) &&
      data.expires_in > 0,
  )
  const now = Date.now()
  return {
    client_id: client,
    scopes,
    issuer,
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    token_type: 'Bearer',
    savedAt: now,
    expires: now + data.expires_in * 1000,
  }
}
async function claims(jwt, client, keyset) {
  const { payload } = await jwtVerify(jwt, keyset, {
    issuer,
    audience: client,
    algorithms: ['RS256'],
    requiredClaims: ['exp', 'sub', 'iat'],
    clockTolerance: 15,
  })
  ensure(typeof payload.sub === 'string' && payload.sub && (!payload.azp || payload.azp === client))
  return payload
}
export async function exchange(pending, params, request = fetch, keyset = keys) {
  ensure(
    pending &&
      Date.now() < pending.expires &&
      params.getAll('state').length === 1 &&
      params.get('state') === pending.state,
  )
  if (params.has('error')) throw new PlanFault('consent_declined')
  const code = params.get('code'),
    client = params.get('client_id') || pending.prior?.client_id
  ensure(
    code &&
      params.getAll('code').length === 1 &&
      params.getAll('client_id').length <= 1 &&
      validId(client) &&
      (!pending.prior || client === pending.prior.client_id),
  )
  const data = await tokens(
    {
      grant_type: 'authorization_code',
      client_id: client,
      code,
      code_verifier: pending.verifier,
      redirect_uri: pending.redirect,
    },
    request,
  )
  const record = normalize(data, client)
  const p = await claims(data.id_token, client, keyset)
  ensure(p.nonce === pending.nonce && (!pending.prior || pending.prior.subject === p.sub))
  return {
    ...record,
    subject: p.sub,
    email: typeof p.email === 'string' ? p.email : '',
    id_token: data.id_token,
    host: pending.host,
  }
}
export async function renew(session, request = fetch, keyset = keys) {
  const data = await tokens(
    { grant_type: 'refresh_token', client_id: session.client_id, refresh_token: session.refresh_token },
    request,
  )
  const next = { ...session, ...normalize(data, session.client_id, session) }
  if (data.id_token) {
    const p = await claims(data.id_token, session.client_id, keyset)
    ensure(p.sub === session.subject)
    next.id_token = data.id_token
  }
  return next
}
export async function revoke(session, request = fetch) {
  const oidc = await request(issuer + '/.well-known/openid-configuration', {
    redirect: 'error',
    signal: AbortSignal.timeout(9000),
  })
  const info = await oidc.json()
  ensure(
    oidc.ok &&
      info.issuer === issuer &&
      info.revocation_endpoint === issuer + '/api/accounts/oauth/revoke',
  )
  const res = await request(info.revocation_endpoint, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
    body: new URLSearchParams({
      token: session.refresh_token,
      token_type_hint: 'refresh_token',
      client_id: session.client_id,
    }),
  })
  return res.status === 200
}
