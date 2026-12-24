import { fileURLToPath } from 'node:url'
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
  const { server } = createApp({ root, env, provider: openAI(env) })
  server.listen(Number(env.PORT || 8787), '127.0.0.1', () => console.log('绘本服务已启动，仅监听本机'))
}
