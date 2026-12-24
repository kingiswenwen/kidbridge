import { DatabaseSync } from 'node:sqlite'
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ServiceError, clean, exhausted, validateInput, validateScenes } from './provider.mjs'

const dayMs = 86400000
const limit = (value) => (Number.isSafeInteger(+value) && +value > 0 ? +value : 0)
const digest = (text) => createHash('sha256').update(text).digest('hex')
const unavailable = '生成服务暂未开放，已保存的绘本可以继续阅读'

// One Node process owns this SQLite database. No await between a limit check and reservation.
export function service({ root, env, provider, now = Date.now, alert = console.warn }) {
  const images = join(root, 'images')
  mkdirSync(images, { recursive: true })
  const db = new DatabaseSync(join(root, 'usage.sqlite'))
  db.exec(`
    CREATE TABLE IF NOT EXISTS books (
      id TEXT PRIMARY KEY, device TEXT, day TEXT, pages INTEGER, ageGroup TEXT,
      style TEXT, bilingual INTEGER, character TEXT, sceneHash TEXT
    );
    CREATE INDEX IF NOT EXISTS device_day ON books(device, day);
    CREATE TABLE IF NOT EXISTS totals (
      month TEXT PRIMARY KEY, text INTEGER DEFAULT 0, image INTEGER DEFAULT 0,
      completedImages INTEGER DEFAULT 0, blocked INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS plans (device TEXT, day TEXT, count INTEGER, PRIMARY KEY(device,day));
    CREATE TABLE IF NOT EXISTS calls (time INTEGER, type TEXT, pages INTEGER, success INTEGER DEFAULT 0);
    DELETE FROM books WHERE character IS NULL;
  `)
  const run = (sql, ...args) => db.prepare(sql).run(...args)
  const get = (sql, ...args) => db.prepare(sql).get(...args)
  const day = () => new Date(now() + 8 * 3600000).toISOString().slice(0, 10)
  const month = () => day().slice(0, 7)
  const active = new Map()
  let writing = 0
  function cleanup() {
    run('DELETE FROM plans WHERE day < ?', day())
    run('DELETE FROM calls WHERE time <= ?', now() - 29 * dayMs)
    run('DELETE FROM books WHERE day < ?', new Date(now() - 90 * dayMs).toISOString().slice(0, 10))
  }
  cleanup()
  const timer = setInterval(cleanup, 12 * 3600000)
  timer.unref()
  function totals() {
    run('INSERT OR IGNORE INTO totals(month) VALUES(?)', month())
    return get('SELECT * FROM totals WHERE month=?', month())
  }
  function gate(type = 'image') {
    const used = totals()
    if (used.blocked) return exhausted
    if (
      env.STORYBOOK_ENABLED !== 'yes' ||
      env.FREE_ONLY_MONTH !== used.month ||
      !env.OPENAI_API_KEY ||
      !env.TEXT_MODEL ||
      !env.IMAGE_MODEL ||
      !limit(env.TEXT_MONTH_LIMIT) ||
      !limit(env.IMAGE_MONTH_LIMIT)
    )
      return unavailable
    if (
      used.image >= limit(env.IMAGE_MONTH_LIMIT) ||
      (type === 'text' && used.text >= limit(env.TEXT_MONTH_LIMIT))
    )
      return exhausted
    return ''
  }
  function quota(device) {
    const count = get(
      'SELECT count(*) AS n, sum(day=?) AS today FROM books WHERE device=? AND day>=?',
      day(),
      device,
      month() + '-01',
    )
    const daily = Math.max(0, limit(env.DAILY_BOOK_LIMIT ?? 2) - count.today)
    const monthly = Math.max(0, limit(env.MONTHLY_BOOK_LIMIT ?? 10) - count.n)
    const imageRemaining = Math.max(0, limit(env.IMAGE_MONTH_LIMIT) - totals().image)
    const reason =
      gate('text') ||
      (!monthly || imageRemaining < 6 ? exhausted : !daily ? '今天的绘本名额已用完，明天再来吧' : '')
    const plansToday = get('SELECT count FROM plans WHERE device=? AND day=?', device, day())?.count || 0
    const planReason =
      gate('text') || (plansToday >= limit(env.DAILY_PLAN_LIMIT ?? 2) ? '今天的备课名额已用完' : '')
    return { daily, monthly, reason, planReason, imageReason: gate(), imageRemaining }
  }
  function check(reason) {
    if (reason) throw new ServiceError(reason === unavailable ? 503 : 429, reason)
  }
  async function call(type, pages, send) {
    check(gate(type))
    const period = month()
    run('UPDATE totals SET ' + type + '=' + type + '+1 WHERE month=?', period)
    const id = run('INSERT INTO calls(time,type,pages) VALUES(?,?,?)', now(), type, pages).lastInsertRowid
    if (gate(type)) alert('绘本月度调用触顶', period, type)
    try {
      const result = await send()
      run('UPDATE calls SET success=1 WHERE rowid=?', id)
      if (type === 'image') run('UPDATE totals SET completedImages=completedImages+1 WHERE month=?', period)
      return result
    } catch (error) {
      if (error.status === 402) {
        run('UPDATE totals SET blocked=1 WHERE month=?', period)
        alert('绘本额度不足，已停止调用', period)
      }
      if (error instanceof ServiceError) throw error
      throw new ServiceError(503, '生成超时或网络异常，请稍后继续')
    }
  }
  async function plan(device, body) {
    check(quota(device).planReason)
    const invalid = () => new ServiceError(400, '请检查课程主题、年龄和语言')
    if (typeof body.en !== 'boolean' || !['3-4', '5-6'].includes(body.ageGroup)) throw invalid()
    const input = {
      topic: clean(body.topic, 110),
      goal: clean(body.goal, 110),
      ageGroup: body.ageGroup,
      en: body.en,
    }
    if (writing >= 4) throw new ServiceError(429, '请稍后再试')
    const today = day()
    run('INSERT INTO plans VALUES(?,?,1) ON CONFLICT(device,day) DO UPDATE SET count=count+1', device, today)
    writing++
    try {
      for (const rewrite of [false, true]) {
        try {
          return await call('text', 4, async () => {
            const data = await provider.generatePlan(input, rewrite)
            if (
              !Array.isArray(data?.lines) ||
              data.lines.length !== 4 ||
              !Array.isArray(data.tasks) ||
              data.tasks.length !== 2
            )
              throw invalid()
            const lines = data.lines.map((v) => clean(v, input.en ? 140 : 45))
            if (lines.some((line) => !(input.en ? /[a-z]/i : /\p{Script=Han}/u).test(line))) throw invalid()
            const tasks = data.tasks.map((item) => {
              if (!Array.isArray(item?.options) || item.options.length !== 2 || ![0, 1].includes(item.answer))
                throw invalid()
              const options = item.options.map((x) => clean(x, 50))
              if (options[0] === options[1]) throw invalid()
              return {
                options,
                answer: item.answer,
                hint: clean(item.hint, 130),
                feedback: clean(item.feedback, 130),
              }
            })
            return { lines, tasks }
          })
        } catch (error) {
          if (rewrite || error.status !== 400) throw error
        }
      }
    } catch (error) {
      run('UPDATE plans SET count=count-1 WHERE device=? AND day=?', device, today)
      throw error
    } finally {
      writing--
    }
  }
  async function story(device, body) {
    const input = validateInput(body)
    const remaining = quota(device)
    check(remaining.reason)
    if (input.pages > remaining.imageRemaining) check(exhausted)
    if (writing >= 4) throw new ServiceError(429, '故事生成繁忙，请稍后再试')
    const id = randomUUID()
    run(
      'INSERT INTO books(id,device,day,pages,ageGroup,style,bilingual) VALUES(?,?,?,?,?,?,?)',
      id,
      device,
      day(),
      input.pages,
      input.ageGroup,
      input.style,
      Number(input.bilingual),
    )
    writing++
    try {
      for (const rewrite of [false, true]) {
        try {
          const result = await call('text', input.pages, async () => {
            const raw = await provider.generateStory(input, rewrite)
            return {
              title: clean(raw?.title, 24),
              english: raw?.english ? clean(raw.english, 80) : undefined,
              character: clean(raw?.character, 160),
              scenes: validateScenes(raw?.scenes, input),
            }
          })
          run('UPDATE books SET character=? WHERE id=?', result.character, id)
          return { storyId: id, title: result.title, english: result.english, scenes: result.scenes }
        } catch (error) {
          if (error.status !== 400) throw error
          if (rewrite) throw new ServiceError(422, '故事未通过适龄检查，请换个想法再试')
        }
      }
    } catch (error) {
      run('DELETE FROM books WHERE id=?', id)
      throw error
    } finally {
      writing--
    }
  }
  function owned(device, id) {
    const book =
      typeof id === 'string' &&
      get('SELECT * FROM books WHERE id=? AND device=? AND character IS NOT NULL', id, device)
    if (!book) throw new ServiceError(404, '找不到本机的绘本草稿，可能已过期')
    return book
  }
  const file = (id, i) => join(images, id, i + '.png')
  const notices = new Map()
  function progress(device, id) {
    const book = owned(device, id)
    return {
      running: active.has(id),
      message: notices.get(id) || '',
      urls: Array.from({ length: book.pages }, (_, i) =>
        existsSync(file(id, i)) ? '/storybook-images/' + id + '/' + i + '.png' : '',
      ),
    }
  }
  async function illustrate(book, scenes, indices) {
    mkdirSync(join(images, book.id), { recursive: true })
    let useReference = true
    for (const index of indices) {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const first = file(book.id, 0)
          const reference = useReference && index && existsSync(first) ? readFileSync(first) : undefined
          const bytes = await call('image', 1, () =>
            provider.generateImage({
              style: book.style,
              character: book.character,
              scene: scenes[index],
              reference,
            }),
          )
          const path = file(book.id, index)
          writeFileSync(path + '.part', bytes)
          renameSync(path + '.part', path)
          break
        } catch (error) {
          if (error.status === 415) useReference = false
          if ([402, 429].includes(error.status) || gate()) throw error
          if (attempt === 1) {
            notices.set(book.id, '部分插画未完成，可单页重试')
            if (error.status === 503) throw error
          }
        }
      }
    }
  }
  function start(device, { storyId, scenes, style, page }) {
    const book = owned(device, storyId)
    if (
      style !== book.style ||
      (page !== undefined && (!Number.isInteger(page) || page < 0 || page >= book.pages))
    )
      throw new ServiceError(400, '画风或页码无效')
    const safe = validateScenes(scenes, book)
    const hash = digest(JSON.stringify(safe))
    if (book.sceneHash && book.sceneHash !== hash) throw new ServiceError(409, '开始绘制后不能更换故事内容')
    const status = progress(device, storyId)
    if (status.running) return status
    const missing = status.urls
      .map((_, i) => i)
      .filter((i) => !status.urls[i] && (page === undefined || page === i))
    if (!missing.length) return status
    check(gate())
    if (active.size >= 3) throw new ServiceError(429, '绘制繁忙，请稍后继续')
    run('UPDATE books SET sceneHash=? WHERE id=?', hash, storyId)
    notices.delete(storyId)
    const job = illustrate(book, safe, missing)
      .catch((error) => {
        notices.set(storyId, error instanceof ServiceError ? error.message : '图片保存失败，请稍后继续')
      })
      .finally(() => active.delete(storyId))
    active.set(storyId, job)
    return progress(device, storyId)
  }
  return {
    story,
    plan,
    start,
    progress,
    quota,
    totals,
    async close() {
      clearInterval(timer)
      await Promise.all(active.values())
      db.close()
    },
  }
}
