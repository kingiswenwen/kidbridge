import { CompactEncrypt, compactDecrypt } from 'jose'
import { createHash, randomUUID } from 'node:crypto'
import { readFileSync, writeFileSync, renameSync, rmSync, openSync, fsyncSync, closeSync } from 'node:fs'
import { join } from 'node:path'
import { PlanFault, renew, revoke } from './identity.mjs'
import { catalog, payload, infer } from './plan.mjs'
import { checkFamilyText, checkModel } from './probe.mjs'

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
  // Model choices share the same atomic, encrypted record as the registration.
  // Expose only the choices. The OAuth identity and tokens never leave this process via /settings.
  const choice = (row) => ({
    mode: row.mode || 'auto',
    subscription: row.model || null,
    ...(profile === 'family'
      ? {
          lesson: row.apiModels?.lesson || null,
          story: row.apiModels?.story || null,
          image: row.apiModels?.image || null,
        }
      : {}),
  })
  const revision = (row) =>
    createHash('sha256')
      .update(JSON.stringify([host, row.version, choice(row), !!row.grant]))
      .digest('hex')
  const status = (entry, privateView = false) => {
    const connected = !!entry.grant
    return {
      connected,
      mode: entry.mode || 'auto',
      ...(profile === 'family' && entry.apiModels ? { apiModels: entry.apiModels } : {}),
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
  // Reuse a newly verified directory for the check -> save sequence, never across grants.
  // Explicit refresh always contacts the service and invalidates a previous lookup on failure.
  let known = null
  async function available(entry, force = false) {
    const current = await grant(entry)
    if (
      !force &&
      known &&
      known.client === current.client_id &&
      known.subject === current.subject &&
      known.issued === current.savedAt &&
      known.until > clock()
    )
      return known.list
    known = null
    const list = await catalog(current, request)
    known = {
      client: current.client_id,
      subject: current.subject,
      issued: current.savedAt,
      until: clock() + 120000,
      list,
    }
    return list
  }
  async function refreshCatalog(entry, choice) {
    const list = await available(entry, true)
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
        if (row.identity && (g.subject !== row.identity.subject || g.client_id !== row.identity.client_id))
          throw new PlanFault('account_mismatch')
        const next = { ...row, identity: identity(g), grant: g, version: randomUUID() }
        delete next.tests
        await refreshCatalog(next)
        row = next
      } else if (op === 'disconnect') {
        known = null
        const revoked = row.grant ? await revoke(row.grant, request).catch(() => false) : true
        row = { identity: row.identity, mode: row.mode, apiModels: row.apiModels, version: randomUUID() }
        await storage.save(row)
        return { ...status(row, true), revoked }
      } else if (op === 'resume') {
        if (body.model && row.model !== body.model) {
          row.previous = choice(row)
          row.changedAt = clock()
          row.version = randomUUID()
        }
        await refreshCatalog(row, body.model)
      } else throw new PlanFault('bad_input', 400)
      return status(row, true)
    })
  }
  // A different candidate may be tested without ever replacing the model used by live jobs.
  // Single-flight protects against duplicate clicks from different tabs or API workers.
  let testing = false,
    starts = []
  const visibleTests = (row) => (row.tests || []).filter((t) => row.models?.some((m) => m.slug === t.model))
  async function testModel(command, signal) {
    const { expected, model } = command
    if (
      command.operation !== (profile === 'family' ? 'family-test' : 'test') ||
      Object.keys(command).sort().join(',') !== 'expected,model,operation' ||
      typeof model !== 'string' ||
      !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,119}$/.test(model)
    )
      throw new PlanFault('bad_input', 400)
    if (testing || busy >= 2) throw new PlanFault('busy', 409)
    starts = starts.filter((t) => t > clock() - 60000)
    if (starts.length >= 12) throw new PlanFault('slow_down', 429)
    testing = true
    ++busy
    try {
      const { key: credential, recovering } = await exclusive(async () => {
        const row = await storage.read()
        if (expected !== revision(row)) throw new PlanFault('stale', 409)
        if (!row.grant) throw new PlanFault('not_linked', 409)
        // Only an explicit retest of this site's active model may resume a limited plan.
        if (row.pause && !(profile === 'family' && row.pause === 'plan_limit' && model === row.model))
          throw new PlanFault(row.pause, 409)
        const recovering = !!row.pause
        const list = await available(row)
        const candidate = list.find((m) => m.slug === model)
        if (!candidate) throw new PlanFault('unavailable_model', 422)
        if (profile === 'life' && candidate.vision === false) throw new PlanFault('requires_vision', 422)
        signal.throwIfAborted()
        row.models = list
        await storage.save(row)
        return { key: row.grant, recovering }
      })
      const start = clock()
      starts.push(start)
      let outcome
      try {
        signal.throwIfAborted()
        const verify = profile === 'family' ? checkFamilyText : checkModel
        const proof = await verify(credential, model, signal, request)
        outcome = { success: true, ...proof }
      } catch (err) {
        const reason = err instanceof PlanFault ? err.code : signal.aborted ? 'timeout' : 'plan_unavailable'
        outcome = { success: false, reason }
      }
      return await exclusive(async () => {
        const row = await storage.read()
        if (expected !== revision(row) || !row.models?.some((m) => m.slug === model))
          throw new PlanFault('stale', 409)
        const testedAt = clock()
        const test = { model, testedAt, latencyMs: Math.max(0, testedAt - start), ...outcome }
        row.tests = [test, ...visibleTests(row).filter((t) => t.model !== model)].slice(0, 100)
        if (test.success) {
          row.lastUsed = testedAt
          if (recovering && row.pause === 'plan_limit' && row.grant?.access_token === credential.access_token)
            row.pause = null
        }
        if (
          ['plan_limit', 'reconnect', 'plan_paused'].includes(test.reason) &&
          row.grant?.access_token === credential.access_token
        )
          row.pause = test.reason
        await storage.save(row)
        return { revision: expected, test }
      })
    } finally {
      --busy
      testing = false
    }
  }
  // Private UDS only. Each socket has exactly one profile. There is no grant import, export or revocation here.
  async function settings(command, signal = AbortSignal.timeout(50000)) {
    if (['test', 'family-test'].includes(command?.operation)) return testModel(command, signal)
    return exclusive(async () => {
      const row = await storage.read()
      const { operation, expected, selection } = command || {}
      if (!['read', 'refresh', 'validate', 'save'].includes(operation)) throw new PlanFault('bad_input', 400)
      const view = () => ({
        revision: revision(row),
        settings: choice(row),
        previous: row.previous || null,
        changedAt: row.changedAt || null,
        plan: status(row),
        subscriptionModels: (row.models || []).map((x) => x.slug),
        ...(profile === 'life' ? { tests: visibleTests(row) } : {}),
      })
      if (operation === 'read') return view()
      if (operation === 'refresh') {
        if (row.grant) {
          const list = await available(row, true)
          row.models = list
          if (profile === 'life') row.tests = visibleTests(row)
          await storage.save(row)
        }
        return view()
      }
      if (expected !== revision(row)) throw new PlanFault('stale', 409)
      const current = choice(row)
      const valid = (value) => typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$/.test(value)
      if (
        !selection ||
        typeof selection !== 'object' ||
        Array.isArray(selection) ||
        Object.keys(selection).sort().join(',') !== Object.keys(current).sort().join(',') ||
        (!['auto', 'api', 'plan'].includes(selection.mode) &&
          !(profile === 'family' && selection.mode === 'plan_first')) ||
        (profile === 'family' && !['lesson', 'story', 'image'].every((key) => valid(selection[key])))
      )
        throw new PlanFault('bad_input', 400)
      if (selection.subscription !== null && !valid(selection.subscription))
        throw new PlanFault('bad_input', 400)
      const changed = selection.subscription !== current.subscription
      if (!row.grant) {
        if (changed || ['plan', 'plan_first'].includes(selection.mode)) throw new PlanFault('not_linked', 409)
      } else if (changed || selection.mode !== 'api') {
        if (!selection.subscription) throw new PlanFault('unavailable_model', 422)
        if (
          ['plan', 'plan_first'].includes(selection.mode) &&
          row.pause &&
          !(selection.mode === 'plan_first' && row.pause === 'plan_limit')
        )
          throw new PlanFault('paused', 409)
        const list = await available(row)
        const chosen = list.find((m) => m.slug === selection.subscription)
        if (!chosen) throw new PlanFault('unavailable_model', 422)
        if (profile === 'life' && chosen.vision === false && changed)
          throw new PlanFault('requires_vision', 422)
        row.models = list
      }
      if (operation === 'validate') return view()
      if (busy) throw new PlanFault('busy', 409)
      if (
        profile === 'life' &&
        (changed || (selection.mode === 'plan' && current.mode !== 'plan')) &&
        selection.subscription &&
        !visibleTests(row).some((t) => t.model === selection.subscription && t.success)
      )
        throw new PlanFault('test_required', 422)
      if (Object.keys(current).every((k) => selection[k] === current[k])) return view()
      row.previous = current
      row.version = randomUUID()
      row.changedAt = clock()
      row.mode = selection.mode
      row.model = selection.subscription
      if (profile === 'family')
        row.apiModels = { lesson: selection.lesson, story: selection.story, image: selection.image }
      await storage.save(row)
      return view()
    })
  }
  async function run(task, signal) {
    if (busy >= 2) throw new PlanFault('busy', 429)
    ++busy
    try {
      const { credential, body } = await exclusive(async () => {
        const row = await storage.read()
        if (row.mode === 'api') throw new PlanFault('disabled', 409)
        if (row.pause) throw new PlanFault(row.pause, row.pause === 'plan_limit' ? 429 : 503)
        if (!row.grant || !row.model) throw new PlanFault('not_linked')
        const body = payload(profile, task, row.model)
        if (
          row.models?.find((m) => m.slug === row.model)?.vision === false &&
          body.input.some((i) => Array.isArray(i.content) && i.content.some((x) => x.type === 'input_image'))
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
    settings,
    run,
    status: async () => status(await storage.read()),
    maintain: () =>
      exclusive(async () => {
        const row = await storage.read()
        if (!row.pause && row.grant && clock() - row.grant.savedAt >= 21 * 86400_000) await grant(row)
      }),
  }
}
