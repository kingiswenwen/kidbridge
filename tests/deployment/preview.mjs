// Run an installed release with the actual unauthenticated API. No real
// credentials or model traffic are needed to verify the public visitor flow.
import { createServer } from 'node:http'
import { createReadStream, statSync } from 'node:fs'
import { resolve, extname, sep } from 'node:path'
import { createApp } from '../../server/http.mjs'

const root = resolve(process.argv[2])
const { server: api, api: model } = createApp({
  root: resolve(process.argv[3]),
  env: {},
  owner: null,
  provider: {},
})
const types = {
  '.js': 'text/javascript',
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
  '.json': 'application/json',
}
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1')
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/storybook-images/')) {
    api.emit('request', req, res)
    return
  }
  const file = resolve(root, url.pathname === '/' ? 'index.html' : '.' + url.pathname)
  if (
    !['GET', 'HEAD'].includes(req.method) ||
    !file.startsWith(root + sep) ||
    !statSync(file, { throwIfNoEntry: false })?.isFile()
  ) {
    res.writeHead(404)
    res.end()
    return
  }
  res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream')
  createReadStream(file)
    .on('error', () => res.destroy())
    .pipe(res)
})
server.listen(0, '127.0.0.1', () => {
  console.log('http://127.0.0.1:' + server.address().port + '/')
})
process.once('SIGTERM', () => {
  server.closeAllConnections()
  server.close(async () => {
    await model.close()
  })
})
