import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { ServiceError } from './provider.mjs'

const derive = promisify(scrypt)
const ttl = 8 * 3600
const windowMs = 15 * 60000
export async function ownerHash(password, salt) {
  return derive(password, Buffer.from(salt, 'hex'), 64, { N: 32768, r: 8, p: 3, maxmem: 67108864 })
}

// A single provisioned account. No sign-up, no client-supplied role or identity.
export function ownerSessions({ owner, env, now = Date.now }) {
  const sessions = new Map(),
    attempts = new Map()
  const origin = env.SITE_ORIGIN
  const name = origin ? '__Host-kb_owner' : 'kb_owner'
  const configured =
    owner &&
    typeof owner.username === 'string' &&
    owner.username.length > 0 &&
    /^[a-f0-9]{48}$/.test(owner.salt) &&
    /^[a-f0-9]{128}$/.test(owner.hash)
  let busy = 0
  function guard(req) {
    const host = req.headers.host
    const local = /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)
    const expected = origin || 'http://' + host
    if (
      (!origin && !local) ||
      (origin && 'https://' + host !== origin) ||
      (req.headers.origin && req.headers.origin !== expected) ||
      (origin && req.method === 'POST' && req.headers.origin !== origin) ||
      ['same-site', 'cross-site'].includes(req.headers['sec-fetch-site'])
    )
      throw new ServiceError(403, '请从本站进入')
    const token = req.headers.cookie
      ?.split(';')
      .map((s) => s.trim())
      .find((s) => s.startsWith(name + '='))
      ?.slice(name.length + 1)
    if (token && sessions.get(token) > now()) return token
    if (token) sessions.delete(token)
    return null
  }
  function cookie(res, token) {
    res.setHeader(
      'Set-Cookie',
      name +
        '=' +
        token +
        '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' +
        (token ? ttl : 0) +
        (origin ? '; Secure' : ''),
    )
  }
  async function login(req, res, body) {
    if (!configured) throw new ServiceError(503, '站长登录暂未配置')
    const ip = (origin && req.headers['x-real-ip']) || req.socket.remoteAddress
    for (const [k, v] of attempts) if (v.until <= now()) attempts.delete(k)
    const meter = attempts.get(ip) || { count: 0, until: now() + windowMs }
    if (meter.count >= 6 || busy >= 2 || attempts.size > 3000) throw new ServiceError(429, '请稍后再试')
    attempts.set(ip, meter)
    meter.count++
    const password = typeof body.password === 'string' && body.password.length <= 256 ? body.password : ''
    busy++
    try {
      const hash = await ownerHash(password, owner.salt)
      if (
        !timingSafeEqual(hash, Buffer.from(owner.hash, 'hex')) ||
        body.username !== owner.username ||
        !password
      )
        throw new ServiceError(401, '账号或密码错误')
    } finally {
      busy--
    }
    attempts.delete(ip)
    for (const [token, expiry] of sessions) if (expiry <= now()) sessions.delete(token)
    if (sessions.size >= 5) sessions.delete(sessions.keys().next().value)
    const token = randomBytes(32).toString('base64url')
    sessions.set(token, now() + ttl * 1000)
    cookie(res, token)
    return token
  }
  function logout(token, res) {
    sessions.delete(token)
    cookie(res, '')
  }
  return { guard, login, logout }
}
