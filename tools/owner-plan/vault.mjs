import { CompactEncrypt, compactDecrypt } from 'jose'
import { randomUUID } from 'node:crypto'
import { readFileSync, writeFileSync, renameSync, rmSync, openSync, fsyncSync, closeSync } from 'node:fs'
import { join } from 'node:path'
import { PlanFault, renew, revoke } from './identity.mjs'
import { catalog, payload, infer } from './plan.mjs'

export function vault(dir, key, profile, host) {
  if (!['life', 'family'].includes(profile) || key.length !== 32) throw new Error('invalid vault')
  const target = join(dir, profile + '.jwe')
  const aad = 'OwnerPlan/v1/' + profile + '/' + host
  return {
    async read() {
      let record
      try {
        record = readFileSync(target, 'utf8')
      } catch (e) {
        if (e.code === 'ENOENT') return {}
        throw e
      }
      const { plaintext, protectedHeader } = await compactDecrypt(record, key, {
        keyManagementAlgorithms: ['dir'],
        contentEncryptionAlgorithms: ['A256GCM'],
      })
      if (protectedHeader.typ !== aad) throw new Error('invalid profile')
      return JSON.parse(new TextDecoder().decode(plaintext))
    },
    async save(data) {
      const jwe = await new CompactEncrypt(new TextEncoder().encode(JSON.stringify(data)))
        .setProtectedHeader({ alg: 'dir', enc: 'A256GCM', typ: aad })
        .encrypt(key)
      const tmp = join(dir, '.' + randomUUID())
      try {
        const fd = openSync(tmp, 'wx', 0o600)
        try {
          writeFileSync(fd, jwe)
          fsyncSync(fd)
        } finally {
          closeSync(fd)
        }
        renameSync(tmp, target)
        const root = openSync(dir, 'r')
        try {
          fsyncSync(root)
        } finally {
          closeSync(root)
        }
      } finally {
        rmSync(tmp, { force: true })
      }
    },
  }
}

// All grant mutations for this registration run through one queue; the two sites never share a refresh token.
export function registration({ profile, host, storage, request = fetch, clock = Date.now }) {
  let queue = Promise.resolve(),
    busy = 0
  const exclusive = async (action) => {
    const result = queue.then(action, action)
    queue = result.catch(() => {})
    return result
  }
  const status = (entry, privateView = false) => {
    const connected = !!entry.grant
    return {
      connected,
      ready: connected && !entry.pause && !!entry.model,
      reason: entry.pause || (!connected ? 'not_linked' : null),
      model: entry.model || null,
      lastUsed: entry.lastUsed || null,
      ...(privateView
        ? {
            host,
            prior: entry.identity || null,
            email: entry.grant?.email || '',
            models: entry.models || [],
          }
        : {}),
    }
  }
  const identity = (g) => ({ client_id: g.client_id, subject: g.subject })
  async function grant(entry) {
    const old = entry.grant
    if (!old) throw new PlanFault('not_linked')
    if (old.expires <= clock() + 120000) {
      try {
        entry.grant = await renew(old, request)
        await storage.save(entry)
      } catch (e) {
        if (
          e instanceof PlanFault &&
          ['reconnect', 'permission_missing', 'authorization_invalid'].includes(e.code)
        ) {
          entry.pause = 'reconnect'
          await storage.save(entry)
        }
        throw e
      }
    }
    return entry.grant
  }
  async function refreshCatalog(entry, choice) {
    const list = await catalog(await grant(entry), request)
    const pick = choice || entry.model
    if (pick && !list.some((x) => x.slug === pick)) throw new PlanFault('unavailable_model')
    entry.models = list
    entry.model = pick || list.find((x) => x.vision === true)?.slug || list[0].slug
    entry.pause = null
    await storage.save(entry)
  }
  async function manage(op, body = {}) {
    return exclusive(async () => {
      let row = await storage.read()
      if (op === 'status') return status(row, true)
      if (busy) throw new PlanFault('busy', 409)
      if (op === 'link') {
        const g = body.grant
        if (
          !g?.access_token ||
          !g.refresh_token ||
          !g.subject ||
          !g.client_id ||
          g.host !== host ||
          !(g.expires > clock()) ||
          !g.scopes?.includes('chatgpt.tokens.use.direct') ||
          !g.scopes?.includes('resource.invoke')
        )
          throw new PlanFault('permission_missing')
        if (
          row.identity &&
          (g.subject !== row.identity.subject || g.client_id !== row.identity.client_id)
        )
          throw new PlanFault('account_mismatch')
        const next = { identity: identity(g), grant: g, model: row.model }
        await refreshCatalog(next)
        row = next
      } else if (op === 'disconnect') {
        const revoked = row.grant ? await revoke(row.grant, request).catch(() => false) : true
        row = { identity: row.identity }
        await storage.save(row)
        return { ...status(row, true), revoked }
      } else if (op === 'resume') await refreshCatalog(row, body.model)
      else throw new PlanFault('bad_input', 400)
      return status(row, true)
    })
  }
  async function run(task, signal) {
    if (busy >= 2) throw new PlanFault('busy', 429)
    ++busy
    try {
      const { credential, body } = await exclusive(async () => {
        const row = await storage.read()
        if (row.pause) throw new PlanFault(row.pause, row.pause === 'plan_limit' ? 429 : 503)
        if (!row.grant || !row.model) throw new PlanFault('not_linked')
        const body = payload(profile, task, row.model)
        if (
          row.models?.find((m) => m.slug === row.model)?.vision === false &&
          body.input.some(
            (i) => Array.isArray(i.content) && i.content.some((x) => x.type === 'input_image'),
          )
        )
          throw new PlanFault('unsupported')
        return { credential: await grant(row), body }
      })
      try {
        const result = await infer(credential, body, signal, request)
        await exclusive(async () => {
          const row = await storage.read()
          row.lastUsed = clock()
          await storage.save(row)
        })
        return { ...result, model: body.model }
      } catch (e) {
        if (
          e instanceof PlanFault &&
          ['plan_limit', 'reconnect', 'access_denied', 'plan_paused'].includes(e.code)
        ) {
          await exclusive(async () => {
            const row = await storage.read()
            if (row.grant?.access_token === credential.access_token) {
              row.pause = e.code
              await storage.save(row)
            }
          })
        }
        throw e
      }
    } finally {
      --busy
    }
  }
  return {
    manage,
    run,
    status: () => exclusive(async () => status(await storage.read())),
    maintain: () =>
      exclusive(async () => {
        const row = await storage.read()
        if (!row.pause && row.grant && clock() - row.grant.savedAt >= 21 * 86400_000) await grant(row)
      }),
  }
}
