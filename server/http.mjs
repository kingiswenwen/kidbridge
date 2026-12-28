import { createPublicKey, verify } from 'node:crypto'
import { createServer } from 'node:http'
import { ownerSessions } from './owner.mjs'
import { Worker } from 'node:worker_threads'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { service } from './service.mjs'
import { ServiceError } from './provider.mjs'

async function json(req) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || ''))
    throw new ServiceError(415, '请求格式错误')
  let size = 0
  const parts = []
  for await (const part of req) {
    size += part.length
    if (size > 24576) throw new ServiceError(413, '输入内容过长')
    parts.push(part)
  }
  try {
    const data = JSON.parse(Buffer.concat(parts).toString())
    if (data && typeof data === 'object' && !Array.isArray(data)) return data
  } catch {
    /* reject below */
  }
  throw new ServiceError(400, '请检查输入内容')
}

// A signature can only authorize a model-settings command for one deployment.
// Public login cookies, user-supplied hosts and API keys confer no such authority.
function modelControl(env) {
  const nonces = new Map()
  let key = null
  if (env.KB_CONSOLE_PUBLIC_KEY) {
    key = createPublicKey({
      key: Buffer.from(env.KB_CONSOLE_PUBLIC_KEY, 'base64'),
      format: 'der',
      type: 'spki',
    })
    if (key.asymmetricKeyType !== 'ed25519') throw new Error('Invalid console verification key')
  }
  return async (req) => {
    const reject = () => {
      throw new ServiceError(403, '管理请求未通过验证')
    }
    const proof = req.headers['x-project-signature']
    if (
      !key ||
      !env.SITE_ORIGIN ||
      req.headers.cookie ||
      req.headers.origin ||
      typeof proof !== 'string' ||
      !/^[a-zA-Z0-9_-]{86}$/.test(proof)
    )
      reject()
    const envelope = await json(req)
    const { version, origin, issued, nonce, command } = envelope
    const now = Date.now()
    if (
      version !== 1 ||
      origin !== env.SITE_ORIGIN ||
      !Number.isSafeInteger(issued) ||
      Math.abs(issued - now) > 60000 ||
      !command ||
      typeof command !== 'object' ||
      Array.isArray(command) ||
      typeof nonce !== 'string' ||
      !/^[0-9a-f-]{36}$/.test(nonce) ||
      !verify(
        null,
        Buffer.from('kidbridge-project-settings\n' + JSON.stringify(envelope)),
        key,
        Buffer.from(proof, 'base64url'),
      )
    )
      reject()
    for (const [id, until] of nonces) if (until < now) nonces.delete(id)
    if (nonces.has(nonce) || nonces.size >= 500) reject()
    nonces.set(nonce, issued + 60000)
    return command
  }
}

export function createApp(options) {
  const checkConsole = modelControl(options.env)
  const api = service(options)
  const sessions = ownerSessions(options)
  // Bounded, private, per-process cache. Coalesce concurrent requests for a
  // version. No permanent derivatives, no public or proxy caching.
  const previews = new Map()
  let queue = Promise.resolve()
  function readerImage(file) {
    const version = statSync(file, { bigint: true }).mtimeNs
    const cached = previews.get(file)
    if (cached?.version === version) {
      previews.delete(file)
      previews.set(file, cached)
      return cached.result
    }
    const result = queue.then(
      () =>
        new Promise((resolve, reject) => {
          const worker = new Worker(new URL('./preview.cjs', import.meta.url), {
            workerData: file,
            execArgv: [],
            env: {},
            resourceLimits: { maxOldGenerationSizeMb: 128 },
          })
          const timer = setTimeout(() => {
            worker.terminate()
            reject(Error('Preview timed out'))
          }, 8000)
          worker.once('message', (bytes) => {
            clearTimeout(timer)
            resolve(bytes)
          })
          worker.once('error', (err) => {
            clearTimeout(timer)
            reject(err)
          })
          worker.once('exit', () => {
            clearTimeout(timer)
            reject(Error('Preview not available'))
          })
        }),
    )
    queue = result.then(
      () => {},
      () => {
        if (previews.get(file)?.result === result) previews.delete(file)
      },
    )
    previews.set(file, { version, result })
    if (previews.size > 32) previews.delete(previews.keys().next().value)
    return result
  }
  const device = 'owner'
  const snapshotQuota = () => ({ ...api.quota(device), asOf: Date.now() })
  let checkUntil = 0,
    checking
  // Never send topics, story text or credentials to the browser for the check.
  // Reuse the result briefly so repeated taps cannot fan out upstream requests.
  async function checkModels() {
    if (!api.health().configured || !options.provider?.checkModels)
      throw new ServiceError(503, '生成服务暂未开放')
    if (!checking || Date.now() >= checkUntil) {
      checkUntil = Date.now() + 30000
      checking = options.provider.checkModels().catch(() => ({ reachable: false }))
    }
    const result = await checking
    return {
      reachable: result.reachable === true,
      authenticated: result.authenticated === true,
      text: result.text === true,
      image: result.image === true,
      ...(options.provider?.planStatus?.() && { ownerPlan: snapshotQuota().ownerPlan }),
    }
  }
  const server = createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    try {
      const url = new URL(req.url, 'http://localhost')
      const route = req.method + ' ' + url.pathname
      if (route === 'POST /api/storybook/project-settings') {
        const command = await checkConsole(req)
        const updated = await options.provider.projectSettings(command, () => api.health().busy, api.runProbe)
        if (command.operation === 'save') checking = null
        const state = api.health()
        return res.end(
          JSON.stringify({
            ...updated,
            usingPlan: !!state.usingPlan,
            imageAvailable: state.imageAvailable,
            textAvailable: state.textAvailable,
          }),
        )
      }
      let token = sessions.guard(req)
      if (route === 'POST /api/storybook/login') {
        const body = await json(req)
        token = await sessions.login(req, res, body)
      }
      if (route === 'POST /api/storybook/logout') {
        await json(req)
        sessions.logout(token, res)
        return res.end(JSON.stringify({ authenticated: false }))
      }
      if (
        token &&
        [
          'GET /api/storybook/session',
          'POST /api/storybook/login',
          'GET /api/storybook/quota',
          'POST /api/storybook/jobs',
          'POST /api/storybook/plan',
          'POST /api/storybook/story',
          'POST /api/storybook/connection',
          'POST /api/storybook/images',
        ].includes(route)
      )
        await options.provider?.refreshPlan?.()
      if (route === 'GET /api/storybook/session' || route === 'POST /api/storybook/login') {
        if (!token) return res.end(JSON.stringify({ authenticated: false }))
        const enabled = api.health().configured
        return res.end(
          JSON.stringify({
            authenticated: true,
            username: options.owner.username,
            features: {
              jobs: true,
              password: true,
              erase: true,
              redraw: true,
              pause: true,
              cancel: true,
              assets: true,
              character: true,
              checkModels: !!options.provider?.checkModels,
            },
            ai: enabled,
            models: enabled
              ? options.provider?.currentModels?.() || {
                  text: options.env.TEXT_MODEL,
                  image: options.env.IMAGE_MODEL,
                }
              : undefined,
            quota: snapshotQuota(),
          }),
        )
      }
      // Public caps only. No balance, personal route, account, job or history.
      if (route === 'GET /api/storybook/limits') return res.end(JSON.stringify(api.publicLimits()))
      if (url.pathname.startsWith('/api/storybook/family/')) {
        const secure = !!options.env.SITE_ORIGIN
        const name = secure ? '__Host-kb_family=' : 'kb_family='
        const cookie = req.headers.cookie
          ?.split(';')
          .map((s) => s.trim())
          .find((s) => s.startsWith(name))
          ?.slice(name.length)
        // Both production reverse proxies overwrite X-Real-IP with remote_addr.
        const ip = secure ? req.headers['x-real-ip'] : req.socket.remoteAddress
        const { device, network, cookie: fresh } = api.familyIdentity(cookie, ip || 'unknown')
        if (route === 'POST /api/storybook/family/sync') {
          return res.end(JSON.stringify(api.familySync(network, await json(req))))
        }
        if (route === 'GET /api/storybook/family/status') {
          const status = api.familyStatus(device, network)
          if (fresh && status.state === 'ready')
            res.setHeader(
              'Set-Cookie',
              name +
                fresh +
                '; HttpOnly; SameSite=Strict; Path=/; Max-Age=2419200' +
                (secure ? '; Secure' : ''),
            )
          return res.end(JSON.stringify(status))
        }
        if (fresh) throw new ServiceError(403, '请从本站进入')
        let result
        if (route === 'POST /api/storybook/family/jobs') result = api.submit(device, await json(req), network)
        else if (route === 'GET /api/storybook/family/jobs')
          result = api.jobStatus(device, url.searchParams.get('id'))
        else if (route === 'POST /api/storybook/family/ack')
          result = api.jobStatus(device, (await json(req)).id, true)
        else throw new ServiceError(404, '接口不存在')
        return res.end(JSON.stringify(result))
      }
      if (!token) throw new ServiceError(401, '请先登录站长账号')
      const image = url.pathname.match(/^\/storybook-images\/([a-f0-9-]{36})\/([0-9])\.png$/)
      if (req.method === 'GET' && image) {
        const file = join(options.root, 'images', image[1], image[2] + '.png')
        if (!existsSync(file)) throw new ServiceError(404, '图片不存在')
        res.setHeader('Content-Type', 'image/png')
        res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
        const size = url.searchParams.get('preview')
        if (size === 'read' || size === 'tiny') {
          try {
            const bytes = (await readerImage(file))[size]
            if (!existsSync(file)) throw new ServiceError(404, '图片不存在')
            res.setHeader('Content-Type', 'image/jpeg')
            res.setHeader('Content-Length', bytes.length)
            return res.end(bytes)
          } catch (error) {
            if (error instanceof ServiceError) throw error
            if (size === 'tiny') {
              res.writeHead(204)
              return res.end()
            }
            // Keep old or unusual PNGs readable if conversion isn't possible.
          }
        }
        const stream = createReadStream(file)
        stream.on('error', () => res.destroy())
        stream.pipe(res)
        return
      }
      let result
      switch (route) {
        case 'POST /api/storybook/connection':
          await json(req)
          result = await checkModels()
          break
        case 'POST /api/storybook/password':
          result = await sessions.password(req, res, await json(req), token)
          break
        case 'POST /api/storybook/erase':
          {
            const input = await json(req)
            result = api.erase(device, input)
            const dir = join(options.root, 'images', input.storyId) + '/'
            for (const path of previews.keys()) if (path.startsWith(dir)) previews.delete(path)
          }
          break
        case 'GET /api/storybook/assets':
          result = api.assets(device)
          break
        case 'POST /api/storybook/pause':
          result = api.pause(device, await json(req))
          break
        case 'GET /api/storybook/quota':
          result = snapshotQuota()
          break
        case 'POST /api/storybook/jobs':
          result = api.submit(device, await json(req))
          break
        case 'GET /api/storybook/jobs':
          result = api.jobStatus(device, url.searchParams.get('id'))
          break
        case 'POST /api/storybook/ack':
          result = api.jobStatus(device, (await json(req)).id, true)
          break
        case 'POST /api/storybook/plan':
          result = await api.plan(device, await json(req))
          break
        case 'POST /api/storybook/story':
          result = await api.story(device, await json(req))
          break
        case 'POST /api/storybook/images':
          result = api.start(device, await json(req))
          break
        case 'GET /api/storybook/images':
          result = api.progress(device, url.searchParams.get('storyId'))
          break
        default:
          throw new ServiceError(404, '接口不存在')
      }
      if (
        [
          'GET /api/storybook/images',
          'GET /api/storybook/jobs',
          'POST /api/storybook/jobs',
          'POST /api/storybook/images',
          'POST /api/storybook/pause',
        ].includes(route)
      )
        result.quota = snapshotQuota()
      res.end(JSON.stringify(result))
    } catch (error) {
      const known = error instanceof ServiceError
      res.statusCode = known ? error.status : 500
      res.end(JSON.stringify({ message: known ? error.message : '服务暂时不可用，请稍后重试' }))
    }
  })
  return { server, api }
}
