import { fileURLToPath } from 'node:url'
import { readFileSync, unlinkSync, existsSync } from 'node:fs'
import { createServer as createSocket } from 'node:net'
import { resolve, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { createApp } from './http.mjs'
import { openAI } from './provider.mjs'

process.umask(0o077)
const env = process.env
const root = env.STORYBOOK_DATA
  ? resolve(env.STORYBOOK_DATA)
  : fileURLToPath(new URL('./data', import.meta.url))
if (process.argv.includes('--stats')) {
  const db = new DatabaseSync(join(root, 'usage.sqlite'), { readOnly: true })
  console.table(db.prepare('SELECT * FROM totals ORDER BY month DESC LIMIT 12').all())
  db.close()
} else {
  const owner = env.OWNER_FILE ? JSON.parse(readFileSync(env.OWNER_FILE, 'utf8')) : null
  // Only the service user and root can access this local, non-HTTP socket.
  // A test key lives in process memory and expires on service restart.
  if (env.KB_KEY_SOCKET && env.STORYBOOK_ENABLED === 'yes') {
    if (existsSync(env.KB_KEY_SOCKET)) unlinkSync(env.KB_KEY_SOCKET)
    const input = createSocket((socket) => {
      let data = ''
      socket.setTimeout(3000, () => socket.destroy())
      socket.setEncoding('utf8')
      socket.on('error', () => {})
      socket.on('data', (part) => {
        data += part
        if (data.length > 512) return socket.destroy()
        if (!data.endsWith('\n')) return
        if (data === 'status\n') {
          data = ''
          return socket.end(JSON.stringify(api.health()))
        }
        const key = data.trim()
        if (!/^sk-[A-Za-z0-9_-]{24,500}$/.test(key)) return socket.destroy()
        env.OPENAI_API_KEY = key
        data = ''
        socket.end('ready')
      })
    })
    input.listen(env.KB_KEY_SOCKET)
  }
  const { server, api } = createApp({ root, env, owner, provider: openAI(env) })
  server.listen(Number(env.PORT || 8787), '127.0.0.1', () => console.log('绘本服务已启动，仅监听本机'))
}
