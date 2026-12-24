import { createServer } from 'node:http'
import { createHmac, randomBytes, randomUUID } from 'node:crypto'
import { createReadStream, existsSync, readFileSync, writeFileSync } from 'node:fs'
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

export function createApp(options) {
  const api = service(options)
  const secretPath = join(options.root, 'cookie-secret')
  if (!existsSync(secretPath)) writeFileSync(secretPath, randomBytes(32), { mode: 0o600, flag: 'wx' })
  const secret = readFileSync(secretPath)
  const sign = (value) => createHmac('sha256', secret).update(value).digest('hex')
  const server = createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    try {
      const url = new URL(req.url, 'http://localhost')
      const image = url.pathname.match(/^\/storybook-images\/([a-f0-9-]{36})\/([0-9])\.png$/)
      if (req.method === 'GET' && image) {
        const file = join(options.root, 'images', image[1], image[2] + '.png')
        if (!existsSync(file)) throw new ServiceError(404, '图片不存在')
        res.setHeader('Content-Type', 'image/png')
        res.setHeader('Cache-Control', 'private, max-age=86400')
        const stream = createReadStream(file)
        stream.on('error', () => res.destroy())
        stream.pipe(res)
        return
      }
      if (
        req.headers['sec-fetch-site'] === 'cross-site' ||
        (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host)
      )
        throw new ServiceError(403, '请从本站进入')
      const route = req.method + ' ' + url.pathname
      const cookie = req.headers.cookie?.match(/(?:^|;\s*)kb_book=([0-9a-f-]{36})\.([0-9a-f]{64})(?:;|$)/)
      let device = cookie?.[1]
      if (!device || sign(device) !== cookie[2]) {
        if (route !== 'GET /api/storybook/quota') throw new ServiceError(401, '请返回绘本架刷新名额')
        device = randomUUID()
        const secure = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host) ? '' : '; Secure'
        res.setHeader(
          'Set-Cookie',
          'kb_book=' +
            device +
            '.' +
            sign(device) +
            '; HttpOnly; Path=/api/storybook; SameSite=Strict; Max-Age=31536000' +
            secure,
        )
      }
      let result
      switch (route) {
        case 'GET /api/storybook/quota':
          result = api.quota(device)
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
      res.end(JSON.stringify(result))
    } catch (error) {
      const known = error instanceof ServiceError
      res.statusCode = known ? error.status : 500
      res.end(JSON.stringify({ message: known ? error.message : '服务暂时不可用，请稍后重试' }))
    }
  })
  return { server, api }
}
