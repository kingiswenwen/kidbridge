import { fileURLToPath } from 'node:url'
import { readFileSync, unlinkSync, existsSync } from 'node:fs'
import { createServer as createSocket } from 'node:net'
import { resolve, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { createApp } from './http.mjs'
import { openAI } from './provider.mjs'

process.umask(0o077)
// Keep injected credentials out of process.env and child process environments.
const env = { ...process.env }
const root = env.STORYBOOK_DATA
  ? resolve(env.STORYBOOK_DATA)
  : fileURLToPath(new URL('./data', import.meta.url))
if (process.argv.includes('--stats')) {
  const db = new DatabaseSync(join(root, 'usage.sqlite'), { readOnly: true })
  console.table(db.prepare('SELECT * FROM totals ORDER BY month DESC LIMIT 12').all())
  db.close()
} else {
  const owner = env.OWNER_FILE ? JSON.parse(readFileSync(env.OWNER_FILE, 'utf8')) : null
  const managed = env.KB_USE_SYSTEMD_AI === 'yes'
  if (managed) {
    // Never fall back to an inherited key when the requested credential is missing.
    delete env.OPENAI_API_KEY
    const dir = env.CREDENTIALS_DIRECTORY
    if (dir) {
      try {
        const secret = readFileSync(join(dir, 'kidbridge-ai'), 'utf8').trim()
        if (/^sk-[A-Za-z0-9_-]{24,500}$/.test(secret)) env.OPENAI_API_KEY = secret
      } catch {
        /* Local lessons and sign-in remain available without a credential. */
      }
    }
  }
  const provider = openAI(env)
  await provider.refreshPlan()
  const { server, api } = createApp({ root, env, owner, provider })
  // Only the service user and root can access the socket in the private runtime directory.
  // Encrypted deployments allow diagnostics but do not accept replacement secrets here.
  if (env.KB_KEY_SOCKET && env.STORYBOOK_ENABLED === 'yes') {
    if (existsSync(env.KB_KEY_SOCKET)) unlinkSync(env.KB_KEY_SOCKET)
    const input = createSocket((socket) => {
      let data = ''
      socket.setTimeout(3000, () => socket.destroy())
      socket.setEncoding('utf8')
      socket.on('error', () => {})
      let done = false
      socket.on('data', (part) => {
        if (done) return
        data += part
        if (data.length > 512) return socket.destroy()
        if (!data.endsWith('\n')) return
        done = true
        if (data === 'check-models\n') {
          socket.setTimeout(18000)
          provider.checkModels().then(
            (result) => socket.end(JSON.stringify(result)),
            () => socket.end('{"reachable":false}'),
          )
          return
        }
        if (data === 'status\n') {
          data = ''
          return provider.refreshPlan().then(() => socket.end(JSON.stringify(api.health())))
        }
        if (managed) return socket.destroy()
        const key = data.trim()
        if (!/^sk-[A-Za-z0-9_-]{24,500}$/.test(key)) return socket.destroy()
        env.OPENAI_API_KEY = key
        data = ''
        socket.end('ready')
      })
    })
    input.listen(env.KB_KEY_SOCKET)
  }
  server.listen(Number(env.PORT || 8787), '127.0.0.1', () => console.log('绘本服务已启动，仅监听本机'))
}
