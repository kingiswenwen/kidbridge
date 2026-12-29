import {
  lessonWorkshop,
  spaceTopic,
  checkedArithmetic,
  checkedMathLesson,
  containsCalculation,
  compatibleAge,
  workshopLesson,
  validCover,
  explicitShare,
  familyBoard,
  sharePicture,
  sharingMotif,
  motifs,
  validShare,
  items,
  shareLimit,
  verifiedSharing,
  edition,
  acceptsDesign,
} from './taskBrief.mjs'
import { validateTask, lessonMeta, validateCoach, validateTeaching } from './activity.mjs'
import { countIssue } from './countLesson.mjs'
import { DatabaseSync } from 'node:sqlite'
import { createHash, randomUUID, randomBytes, createHmac } from 'node:crypto'
import { rmSync, statSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  ServiceError,
  familyActivity,
  clean,
  chinese,
  characterCard,
  pageConstraints,
  exhausted,
  validateInput,
  validateScenes,
} from './provider.mjs'

const dayMs = 86400000
const digest = (text) => createHash('sha256').update(text).digest('hex')
const unavailable = '生成服务暂未开放，已保存的绘本可以继续阅读'

// An approved grant can span a calendar boundary. A multi-month window
// requires a real cut-off date. An empty or malformed value never enables AI.
function approvedMonth(env, month) {
  const allowed = (env.FREE_ONLY_MONTH || '').split(',')
  if (!allowed.every((value) => /^\d{4}-(0[1-9]|1[0-2])$/.test(value))) return false
  if (allowed.length > 1 && !Number.isFinite(Date.parse(env.FREE_UNTIL))) return false
  return allowed.includes(month)
}
// The narrative can vary freely within a reviewed arithmetic interaction.
// Never accept model-authored allocation claims or substitute a failed story.
function familySharing(input, spec, data) {
  const { en } = input
  const invalid = () => {
    throw new ServiceError(400, 'AI 返回的内容或封面与主题不符，未保存为课程。')
  }
  const text = (s, max = en ? 135 : 68) => {
    const v = en ? clean(s, max) : chinese(s, max)
    if (
      !(en ? /[a-z]/i : /\p{Script=Han}/u).test(v) ||
      /\d|[零二三四五六七八九十]|各得|\b(?:zero|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|after (?:the )?first share)\b/i.test(
        v,
      )
    )
      invalid()
    return v
  }
  if (!validCover(data?.cover) || data.cover.focus !== sharePicture(spec.object)) invalid()
  const { focus, accent, palette, layout } = data.cover
  const opening = text(data.opening, en ? 190 : 75),
    reflection = text(data.reflection),
    title = text(data.title, 64)
  if (
    en &&
    new RegExp('\\b(?:a|an|one)\\s+(?:[a-z]+\\s+){0,2}' + spec.object + '\\b', 'i').test(
      title + ' ' + opening,
    )
  )
    invalid()
  if (/分分享|分享分享|的的|怎么怎么/.test(title)) invalid()
  const scene = sharingMotif(input)
  const interest = scene && motifs[scene][+en]
  const item = en ? items[spec.object][1] : items[spec.object][0].slice(1)
  // The constrained sharing contract has no model-authored answer options.
  // Validate the item and motif against the fields the family actually sees.
  if (
    !title.toLowerCase().includes(item) ||
    !opening.toLowerCase().includes(item) ||
    (spec.recipient === 'bird' && !/\bbirds?\b|小鸟|只鸟/i.test(opening + ' ' + title)) ||
    (interest && !opening.toLowerCase().includes(interest))
  )
    invalid()
  const mode = /留下不够|set aside extras|leave extras/i.test(input.goal)
    ? 'excess'
    : /检查余下|check if everyone|another full round/i.test(input.goal)
      ? 'round'
      : /对齐各份|align groups|compare rows/i.test(input.goal)
        ? 'compare'
        : null
  const { shares: k, target: n } = spec
  const candidates = Array.from({ length: shareLimit - k + 1 }, (_, i) => k + i).filter(
    (v) => v !== n && (mode === 'excess' ? v % k !== 0 : v % k === 0 && (mode !== 'round' || v >= 2 * k)),
  )
  const transferTotal = mode
    ? candidates.sort((a, b) => Math.abs(a - n) - Math.abs(b - n) || b - a)[0]
    : undefined
  const b = verifiedSharing(
    { coach: {}, lines: [], edition, origin: 'model', cover: { focus, accent, palette, layout } },
    spec,
    en,
    { ...input, transferTotal },
  )
  b.title = title
  b.lines[0] = opening + ' ' + b.lines[0]
  b.lines[3] = /不能.*一样多|不会剩|必须.*分完|cannot.*equal|can't.*equal|without.*left|none.*left/i.test(
    reflection,
  )
    ? en
      ? 'How do we check that the groups are equal and no whole round remains?'
      : '怎样看出各份一样多，而且不够再分一轮？'
    : reflection
  if (interest || spaceTopic(input.topic + ' ' + input.goal)) {
    const intro = !interest
      ? en
        ? 'In space'
        : '在太空里'
      : en
        ? {
            train: 'On the train',
            rocket: 'On the rocket',
            dinosaur: 'At the dinosaur picnic',
            ocean: 'By the ocean',
            forest: 'In the forest',
          }[scene]
        : {
            train: '在火车上',
            rocket: '在火箭舱里',
            dinosaur: '在恐龙野餐会上',
            ocean: '在海洋乐园',
            forest: '在森林里',
          }[scene]
    const setScene = (line) => intro + (en ? ', ' + line.replace(/^Share /, 'share ') : '，' + line)
    b.lines[1] = setScene(b.lines[1])
    b.lines[2] = setScene(b.lines[2])
    b.coach.support.line = setScene(b.coach.support.line)
  }
  if (mode) {
    b.tasks[0].hint = {
      excess: en
        ? 'Line up the groups. Can the extras fill a whole round?'
        : '排齐各份，看看盘外的零头够不够再分一整轮。',
      compare: en
        ? 'Start each row at the same edge. Which one sticks out?'
        : '从同一边排起，比一比哪一排更长。',
      round: en
        ? 'Point to every plate in turn. Can you go around again?'
        : '轮流点每只盘子，够每人再拿一个吗？',
    }[mode]
  }
  b.coach.home = text(data.home)
  b.coach.paths.practice.intro = text(data.practiceIntro, 95)
  b.coach.paths.challenge.intro = text(data.challengeIntro, 95)
  if (b.coach.paths.practice.intro === b.coach.paths.challenge.intro || new Set(b.lines).size !== 4) invalid()
  const boards = [b.tasks[0], b.coach.support.task, b.tasks[1]]
  if (
    !boards.every(validShare) ||
    new Set(boards.map((t) => [t.object, t.target, t.shares].join('/'))).size !== boards.length
  )
    invalid()
  validateTeaching(b.lines, b.tasks, b.coach, en)
  return b
}

function checkedWorkshop(input, spec, data) {
  const invalid = () => {
    throw new ServiceError(400, 'AI 返回的内容或封面与主题不符，未保存为课程。')
  }
  if (!validCover(data?.cover) || data.tasks || data.answer || data.options) invalid()
  if (Object.keys(data).some((key) => !['title', 'opening', 'reflection', 'home', 'cover'].includes(key)))
    invalid()
  const { focus, accent, palette, layout } = data.cover
  const story = { cover: { focus, accent, palette, layout } }
  for (const name of ['title', 'opening', 'reflection', 'home']) {
    const v = input.en ? clean(data[name], name === 'title' ? 64 : 145) : chinese(data[name], 64)
    if (
      !(input.en ? /[a-z]/i : /\p{Script=Han}/u).test(v) ||
      /\d|[二三四五六七八九十]点|\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)\b/i.test(
        v,
      )
    )
      invalid()
    story[name] = v
  }
  if (
    !(
      spec.type === 'clock' ? /钟|时针|分针|clock/i : /数|加|算|减|剩|拿走|count|add|subtract|take away/i
    ).test(story.title + story.opening)
  )
    invalid()
  const motif = sharingMotif(input)
  if (motif && !story.opening.toLowerCase().includes(motifs[motif][+input.en])) invalid()
  if (
    !motif &&
    spaceTopic(input.topic + ' ' + input.goal) &&
    (focus !== 'star' || !(input.en ? /\bstars?\b/i : /星/).test(story.opening))
  )
    invalid()
  const result = workshopLesson(spec, input.en, story)
  if (
    spec.type !== 'clock' &&
    !checkedMathLesson({ ...result, en: input.en, topic: input.topic, custom: input.goal })
  )
    invalid()
  validateTeaching(result.lines, result.tasks, result.coach, input.en)
  return result
}

// One Node process owns this SQLite database. No await between a limit check and reservation.
export function service({ root, env, provider, now = Date.now, alert = console.warn }) {
  const acceptance = env.FAMILY_TRIAL_MODE === 'acceptance'
  const limit = (value) =>
    acceptance && value === 'unlimited'
      ? Number.MAX_SAFE_INTEGER
      : Number.isSafeInteger(+value) && +value > 0
        ? +value
        : 0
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
    CREATE TABLE IF NOT EXISTS removed (device TEXT, day TEXT, count INTEGER, PRIMARY KEY(device,day));
    CREATE TABLE IF NOT EXISTS plans (device TEXT, day TEXT, count INTEGER, PRIMARY KEY(device,day));
    CREATE TABLE IF NOT EXISTS imageReturns (month TEXT PRIMARY KEY, credits INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS usageEvents (
      eventId INTEGER PRIMARY KEY, device TEXT, at INTEGER, kind TEXT, page INTEGER,
      state TEXT, requests INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS generationJobs (
      id TEXT PRIMARY KEY, device TEXT, kind TEXT, fingerprint TEXT, created INTEGER,
      state TEXT, result TEXT
    );
    CREATE TABLE IF NOT EXISTS generationReceipts (
      jobId TEXT PRIMARY KEY, eventId INTEGER UNIQUE, finished INTEGER, failure TEXT, route TEXT
    );
    CREATE TABLE IF NOT EXISTS calls (time INTEGER, type TEXT, pages INTEGER, success INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS familyPool (
      id INTEGER PRIMARY KEY CHECK(id=1), secret TEXT NOT NULL, used INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS familySync (
      access TEXT PRIMARY KEY, version INTEGER NOT NULL, payload TEXT NOT NULL, updated INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS familyAttempts (
      job TEXT PRIMARY KEY, network TEXT NOT NULL, at INTEGER NOT NULL
    );
    DELETE FROM books WHERE character IS NULL;
  `)
  const run = (sql, ...args) => db.prepare(sql).run(...args)
  const get = (sql, ...args) => db.prepare(sql).get(...args)
  run('INSERT OR IGNORE INTO familyPool(id,secret) VALUES(1,?)', randomBytes(32).toString('hex'))
  const secret = get('SELECT secret FROM familyPool').secret
  const hashFamily = (s) => createHmac('sha256', secret).update(s).digest('hex')
  // A random browser capability authorizes only that browser's text jobs.
  // A separately keyed network bucket limits cookie churn without storing IPs.
  function familyIdentity(cookie, address) {
    const [value, mac] = (cookie || '').split('.')
    const valid = /^[a-f0-9]{48}$/.test(value) && mac === hashFamily('cookie:' + value)
    const id = valid ? value : randomBytes(24).toString('hex')
    return {
      device: 'family:' + digest(id),
      network: hashFamily('net:' + address),
      cookie: valid ? null : id + '.' + hashFamily('cookie:' + id),
    }
  }
  // The sync endpoint only handles opaque, size-bounded envelopes. Possession
  // of the random family code is independent of AI access and owner login.
  const syncRates = new Map()
  function familySync(network, body) {
    const invalid = () => {
      throw new ServiceError(400, '同步请求无效')
    }
    const { action, access, version, payload } = body
    if (
      !['read', 'create', 'write', 'delete'].includes(action) ||
      typeof access !== 'string' ||
      !/^[0-9a-f]{64}$/.test(access)
    )
      invalid()
    const time = now()
    const cutoff = time - 90 * 86400000
    const key = hashFamily('sync:' + access)
    for (const [k, r] of syncRates) if (r.until <= time) syncRates.delete(k)
    const rate = syncRates.get(network) || { until: time + 60000, count: 0, created: 0 }
    if (++rate.count > 100 || (action === 'create' && ++rate.created > 6) || syncRates.size > 5000)
      throw new ServiceError(429, '请稍后再试')
    syncRates.set(network, rate)
    const item = get('SELECT version,updated,payload FROM familySync WHERE access=?', key)
    if (action === 'create') {
      run('DELETE FROM familySync WHERE updated<?', cutoff)
      if (item || get('SELECT count(*) AS n FROM familySync').n >= 10000)
        throw new ServiceError(409, '无法新建同步')
    } else if (!item || item.updated < cutoff) throw new ServiceError(404, '未找到同步档案')
    if (action === 'read') return item
    if (action !== 'create' && item.version !== version) throw new ServiceError(409, '另一台设备已更新')
    if (action === 'delete') {
      run('DELETE FROM familySync WHERE access=?', key)
      return { removed: true }
    }
    if (
      typeof payload !== 'string' ||
      payload.length < 48 ||
      payload.length > 23500 ||
      !/^[A-Za-z0-9+/]+=*$/.test(payload)
    )
      invalid()
    const next = (item?.version || 0) + 1
    run('INSERT OR REPLACE INTO familySync VALUES(?,?,?,?)', key, next, payload, time)
    return { version: next, updated: time }
  }
  const day = () => new Date(now() + 8 * 3600000).toISOString().slice(0, 10)
  const month = () => day().slice(0, 7)
  // Events contain no submitted material, generated content or credentials.
  const reserve = (device, kind, page = null) =>
    run(
      "INSERT INTO usageEvents(device,at,kind,page,state) VALUES(?,?,?,?,'reserved')",
      device,
      now(),
      kind,
      page,
    ).lastInsertRowid
  const settle = (id, state) => run('UPDATE usageEvents SET state=? WHERE eventId=?', state, id)
  function beginText(device, kind, jobId) {
    const event = reserve(device, kind)
    if (jobId) run('INSERT INTO generationReceipts(jobId,eventId) VALUES(?,?)', jobId, event)
    return event
  }
  function receipt(device, id) {
    return get(
      'SELECT e.eventId,e.requests,e.state AS settlement,r.failure,r.route,r.finished-e.at AS durationMs FROM generationReceipts r JOIN usageEvents e ON e.eventId=r.eventId WHERE e.device=? AND r.jobId=?',
      device,
      id,
    )
  }
  run("UPDATE usageEvents SET state='interrupted' WHERE state='reserved'")
  const textJobs = new Set()
  // Restart cannot safely replay an upstream call. Preserve its ID and expose the interruption.
  run("UPDATE generationJobs SET state='interrupted' WHERE state='running'")
  function expireJobs() {
    run(
      "UPDATE generationJobs SET result=NULL, state=CASE WHEN state='failed' THEN 'failed' ELSE 'expired' END WHERE created<? AND result IS NOT NULL",
      now() - 3600000,
    )
  }
  expireJobs()
  const expiry = setInterval(expireJobs, 60000)
  expiry.unref()
  function jobStatus(device, id, ack = false) {
    const row = get(
      'SELECT kind,state,result,created FROM generationJobs WHERE device=? AND id=?',
      device,
      id,
    )
    if (!row) throw new ServiceError(404, '未找到这次生成任务')
    const saved = ack && row.state === 'done'
    if (row.result && (saved || row.created < now() - 3600000)) {
      row.state = saved ? 'saved' : row.state === 'failed' ? 'failed' : 'expired'
      run('UPDATE generationJobs SET result=NULL,state=? WHERE id=?', row.state, id)
      row.result = null
    }
    const charge = receipt(device, id)
    const terminal =
      row.state === 'failed' && !row.result && charge?.failure === 'timeout'
        ? { error: { status: 504, message: '生成服务等待超时' } }
        : {}
    return {
      id,
      kind: row.kind,
      state: row.state,
      charge,
      ...(row.result ? JSON.parse(row.result) : terminal),
    }
  }
  function submit(device, { id, kind, input, guardian }, network) {
    const family = device.startsWith('family:')
    if (
      family &&
      (!network ||
        kind !== 'plan' ||
        guardian !== true ||
        input?.edition !== edition ||
        input?.adaptive !== true ||
        input?.guided !== true ||
        !['3-4', '5-6', '7'].includes(input?.ageGroup) ||
        typeof input?.en !== 'boolean' ||
        Object.keys(input).some(
          (k) => !['topic', 'goal', 'adaptive', 'guided', 'edition', 'ageGroup', 'en'].includes(k),
        ))
    )
      throw new ServiceError(400, '请检查课程主题、年龄和语言')
    if (
      typeof id !== 'string' ||
      !/^[a-f0-9-]{36}$/.test(id) ||
      !['plan', 'story'].includes(kind) ||
      !input ||
      typeof input !== 'object'
    )
      throw new ServiceError(400, '无效的生成任务')
    const fingerprint = digest(JSON.stringify(input))
    const old = get('SELECT device,kind,fingerprint FROM generationJobs WHERE id=?', id)
    if (old) {
      if (old.device !== device || old.kind !== kind || old.fingerprint !== fingerprint)
        throw new ServiceError(409, '任务内容已改变')
      return jobStatus(device, id)
    }
    if (family) {
      clean(input.topic, 110)
      clean(input.goal, 110)
      if (!checkedArithmetic(input) || !compatibleAge(input.topic, input.ageGroup))
        throw new ServiceError(400, '请核对年龄或输入一道 20 以内的加减法')
      const spec = familyBoard(input)
      if (spec && !validShare(spec))
        throw new ServiceError(400, '请核对均分题，使用 2–20 个物品和 2–5 位朋友，每人至少一个。')
      const blockIssue = !spec && countIssue(input)
      if (blockIssue === 'total')
        throw new ServiceError(
          400,
          input.en
            ? 'Keep the total in the counting range, between 2 and 5 blocks.'
            : '请把积木总数改到指定范围内，至少 2 块，最多 5 块。',
        )
      if (blockIssue)
        throw new ServiceError(
          400,
          input.en
            ? 'Leave both group sizes blank or give two different amounts of 1–5 blocks. A counting limit must be at least 2 and cover both groups.'
            : '可以不写数量，或写两组不同的数量，每组 1–5 块。指定上限时，上限至少为 2，两组都不能超出。',
        )
      if (familyStatus(device, network).state !== 'ready') throw new ServiceError(429, '家庭试用暂不可用')
      run('INSERT INTO familyAttempts VALUES(?,?,?)', id, network, now())
    }
    if (writing >= 4) throw new ServiceError(429, '生成繁忙，请稍后再试')
    run("INSERT INTO generationJobs VALUES(?,?,?,?,?,'running',NULL)", id, device, kind, fingerprint, now())
    const complete = (state, payload, failure = null) => {
      try {
        db.exec('BEGIN IMMEDIATE')
        if (state === 'done' && kind === 'plan') {
          run(
            "UPDATE usageEvents SET state='spent' WHERE eventId=(SELECT eventId FROM generationReceipts WHERE jobId=?)",
            id,
          )
        }
        run('UPDATE generationReceipts SET finished=?,failure=? WHERE jobId=?', now(), failure, id)
        run('UPDATE generationJobs SET state=?,result=? WHERE id=?', state, JSON.stringify(payload), id)
        db.exec('COMMIT')
      } catch {
        if (db.isTransaction) db.exec('ROLLBACK')
        alert('任务结果暂存失败', kind)
        run("UPDATE generationJobs SET state='interrupted' WHERE id=?", id)
        run(
          "UPDATE usageEvents SET state='interrupted' WHERE state='reserved' AND eventId=(SELECT eventId FROM generationReceipts WHERE jobId=?)",
          id,
        )
      }
    }
    const task = (kind === 'plan' ? plan : story)(device, input, id)
      .then(
        (data) => complete('done', { data }),
        (error) =>
          complete(
            'failed',
            {
              error: {
                status: error.status || 503,
                message: error instanceof ServiceError ? error.message : '生成服务中断',
              },
            },
            error.category ||
              {
                400: 'validation',
                422: 'validation',
                504: 'timeout',
                429: 'limit',
                402: 'limit',
                502: 'upstream',
              }[error.status] ||
              'service',
          ),
      )
      .finally(() => textJobs.delete(task))
    textJobs.add(task)
    return jobStatus(device, id)
  }
  const active = new Map()
  const controllers = new Map()
  const paused = new Set()
  const currentPages = new Map()
  let writing = 0
  function cleanup() {
    run('DELETE FROM familySync WHERE updated<?', now() - 90 * dayMs)
    run(
      'DELETE FROM generationReceipts WHERE jobId IN (SELECT id FROM generationJobs WHERE created<=?)',
      now() - 29 * dayMs,
    )
    run('DELETE FROM familyAttempts WHERE at <= ?', now() - dayMs)
    run('DELETE FROM usageEvents WHERE at <= ?', now() - 29 * dayMs)
    run('DELETE FROM generationJobs WHERE created <= ?', now() - 29 * dayMs)
    // Historical daily aggregates back the same 29-day usage window. Only
    // today's primary key participates in the daily limit.
    run(
      'DELETE FROM plans WHERE day < ?',
      new Date(now() + 8 * 3600000 - 29 * dayMs).toISOString().slice(0, 10),
    )
    run('DELETE FROM removed WHERE day < ?', month() + '-01')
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
  const planState = () => provider.planStatus?.()
  const planEnabled = () => planState()?.mode !== 'api' && !!planState()?.ready
  const usePlan = (reason) =>
    planEnabled() && (['plan', 'plan_first'].includes(planState()?.mode) || !!reason)
  let keyRejectedUntil = 0
  function apiGate(used = totals()) {
    if (used.blocked) return exhausted
    if (
      !approvedMonth(env, used.month) ||
      (env.FREE_UNTIL && !(Date.parse(env.FREE_UNTIL) > now())) ||
      !env.OPENAI_API_KEY ||
      !env.TEXT_MODEL ||
      !env.IMAGE_MODEL ||
      now() < keyRejectedUntil
    )
      return unavailable
    return ''
  }
  function familyGate() {
    const cap = limit(env.FAMILY_TRIAL_REQUESTS)
    if (!cap || env.STORYBOOK_ENABLED !== 'yes' || !env.FREE_UNTIL || apiGate()) return 'closed'
    if (totals().text >= limit(env.TEXT_MONTH_LIMIT)) return 'full'
    return get('SELECT used FROM familyPool').used >= cap ? 'full' : ''
  }
  function familyStatus(device, network) {
    const recent = get(
      "SELECT count(*) AS attempts, max(state='running') AS busy, max(state IN ('done','saved','expired')) AS spent FROM generationJobs WHERE device=? AND created>?",
      device,
      now() - 28 * dayMs,
    )
    // The time-bounded acceptance deployment allows repeat lessons. Keep the
    // in-flight lock, duplicate detection and a burst guard on the public API.
    if (acceptance) {
      const burst = get(
        'SELECT count(*) AS attempts FROM familyAttempts WHERE network=? AND at>?',
        network,
        now() - 60000,
      )
      const state = recent.busy
        ? 'running'
        : burst.attempts >= 6
          ? 'limited'
          : familyGate() || (writing >= 2 ? 'busy' : 'ready')
      return { state, edition, acceptance: true }
    }
    const net = get(
      'SELECT count(*) AS attempts FROM familyAttempts WHERE network=? AND at>?',
      network,
      now() - dayMs,
    )
    const state = recent.spent
      ? 'used'
      : recent.busy
        ? 'running'
        : recent.attempts >= 3 || net.attempts >= 4
          ? 'limited'
          : familyGate() || (writing >= 2 ? 'busy' : 'ready')
    return {
      state,
      edition,
      attemptsLeft: state === 'ready' ? Math.max(0, Math.min(3 - recent.attempts, 4 - net.attempts)) : 0,
    }
  }
  function gate(type = 'image') {
    const used = totals()
    if (env.STORYBOOK_ENABLED !== 'yes' || !limit(env.TEXT_MONTH_LIMIT) || !limit(env.IMAGE_MONTH_LIMIT))
      return unavailable
    if (
      type === 'image' ? used.image >= limit(env.IMAGE_MONTH_LIMIT) : used.text >= limit(env.TEXT_MONTH_LIMIT)
    )
      return type === 'image' ? '本月插画请求已用完' : '本月共享文字请求已用完'
    const reason = apiGate(used)
    if (type === 'text' && planState()?.mode === 'plan_first') {
      if (planEnabled()) return ''
      if (planState()?.connected && planState()?.reason === 'plan_limit') return reason
      return '个人订阅不可用，请在管理后台检查授权'
    }
    if (type === 'text' && (reason || planState()?.mode === 'plan')) {
      if (planEnabled()) return ''
      if (planState()?.mode === 'api') return reason
      if (planState()?.reason === 'plan_limit') return 'ChatGPT 订阅已达用量上限，请查看套餐用量'
      if (planState()?.reason === 'reconnect') return '请在站长工具重新授权 ChatGPT 订阅'
      if (planState()?.mode === 'plan') return '个人订阅不可用，请在管理后台检查授权'
    }
    if (type === 'image' && reason && planEnabled()) return '插画需要可用的 API，文字可继续保存，恢复后可续画'
    return reason
  }
  function publicLimits() {
    if (acceptance) return { acceptance: true }
    return {
      dailyLessons: limit(env.DAILY_PLAN_LIMIT ?? 2),
      dailyBooks: limit(env.DAILY_BOOK_LIMIT ?? 2),
      monthlyBooks: limit(env.MONTHLY_BOOK_LIMIT ?? 10),
      monthlyText: limit(env.TEXT_MONTH_LIMIT),
      monthlyImages: limit(env.IMAGE_MONTH_LIMIT),
    }
  }
  function quota(device) {
    const count = get(
      'SELECT count(*) AS n, sum(day=?) AS today FROM books WHERE device=? AND day>=?',
      day(),
      device,
      month() + '-01',
    )
    const removed = get(
      'SELECT coalesce(sum(count),0) AS n,coalesce(sum(CASE WHEN day=? THEN count ELSE 0 END),0) AS today FROM removed WHERE device=? AND day>=?',
      day(),
      device,
      month() + '-01',
    )
    const daily = Math.max(0, limit(env.DAILY_BOOK_LIMIT ?? 2) - count.today - removed.today)
    const monthly = Math.max(0, limit(env.MONTHLY_BOOK_LIMIT ?? 10) - count.n - removed.n)
    const usage = totals()
    const personal = planState()
    const apiReason = apiGate(usage)
    const textOnly = planEnabled() && !!apiReason
    const returned = get('SELECT credits FROM imageReturns WHERE month=?', usage.month)?.credits || 0
    const requestRemaining = Math.max(0, limit(env.IMAGE_MONTH_LIMIT) - usage.image)
    const imageRemaining = textOnly ? 0 : requestRemaining + returned
    const textRemaining = Math.max(0, limit(env.TEXT_MONTH_LIMIT) - usage.text)
    const reason =
      gate('text') ||
      (!monthly
        ? '本月绘本本数已用完'
        : !daily
          ? '今天的绘本名额已用完，明天再来吧'
          : !textOnly && requestRemaining < 6
            ? '插画不足六页'
            : '')
    const plansToday = get('SELECT count FROM plans WHERE device=? AND day=?', device, day())?.count || 0
    const planReason =
      gate('text') || (plansToday >= limit(env.DAILY_PLAN_LIMIT ?? 2) ? '今天的备课名额已用完' : '')
    const planRemaining = planReason
      ? 0
      : Math.min(textRemaining, Math.max(0, limit(env.DAILY_PLAN_LIMIT ?? 2) - plansToday))
    const deadline =
      env.FREE_UNTIL && Number.isFinite(Date.parse(env.FREE_UNTIL))
        ? new Date(env.FREE_UNTIL).toISOString()
        : null
    return {
      // New clients check this on the authenticated quota endpoint before
      // starting a paid adaptive request during a staggered upgrade.
      ...(acceptance && { acceptance: true }),
      adaptiveLessons: true,
      guidedLessons: true,
      planEdition: edition,
      ...(personal && { ownerPlan: { ...personal, active: usePlan(apiReason) }, textOnly }),
      ledger: db
        .prepare(
          `SELECT e.eventId,e.at,e.kind,e.page,e.state,e.requests,substr(r.jobId,1,8) AS ref,r.failure,r.route,r.finished-e.at AS durationMs,j.state AS delivery
          FROM usageEvents e LEFT JOIN generationReceipts r ON r.eventId=e.eventId
          LEFT JOIN generationJobs j ON j.id=r.jobId AND j.device=e.device
          WHERE e.device=? ORDER BY e.eventId DESC LIMIT 30`,
        )
        .all(device),
      accounting: {
        period: usage.month,
        day: day(),
        imageLimit: limit(env.IMAGE_MONTH_LIMIT),
        imageRequests: usage.image,
        returned,
        netImages: usage.image - returned,
        planLimit: limit(env.DAILY_PLAN_LIMIT ?? 2),
        plansToday,
      },
      daily,
      monthly,
      reason,
      planReason,
      planRemaining,
      availableImages: gate() ? 0 : requestRemaining,
      availableBooks: reason ? 0 : Math.min(daily, monthly, textRemaining),
      dailyLessonRemaining: Math.max(0, limit(env.DAILY_PLAN_LIMIT ?? 2) - plansToday),
      imageReason: gate(),
      imageRemaining,
      requestRemaining,
      textRemaining,
      deadline,
    }
  }
  function check(reason) {
    if (reason) throw new ServiceError(reason === unavailable ? 503 : 429, reason)
  }
  let probing = false
  // Diagnostic requests have the same monthly caps, but no fallback, public assets or book records.
  async function runProbe(field, send) {
    const type = field === 'image' ? 'image' : 'text'
    const used = totals()
    if (probing || writing || active.size) throw new ServiceError(409, '当前有任务进行中')
    if (
      env.STORYBOOK_ENABLED !== 'yes' ||
      used[type] >= limit(type === 'image' ? env.IMAGE_MONTH_LIMIT : env.TEXT_MONTH_LIMIT)
    )
      throw new ServiceError(429, exhausted)
    if (field !== 'subscription') check(apiGate(used))
    const id = run('INSERT INTO calls(time,type,pages) VALUES(?,?,0)', now(), type).lastInsertRowid
    run('UPDATE totals SET ' + type + '=' + type + '+1 WHERE month=?', month())
    probing = true
    try {
      const proof = await send()
      run('UPDATE calls SET success=1 WHERE rowid=?', id)
      return proof
    } finally {
      probing = false
    }
  }
  async function call(type, pages, send, event) {
    const family = type === 'family'
    if (family) {
      if (familyGate()) throw new ServiceError(429, '家庭试用暂不可用')
      await provider.prepareFamily?.()
      if (familyGate()) throw new ServiceError(429, '家庭试用暂不可用')
      // Persist the reservation before dispatch. Restarts and failure never refund API calls.
      if (
        !run('UPDATE familyPool SET used=used+1 WHERE id=1 AND used<?', limit(env.FAMILY_TRIAL_REQUESTS))
          .changes
      )
        throw new ServiceError(429, '家庭试用暂不可用')
    } else check(gate(type))
    const period = month()
    run('UPDATE usageEvents SET requests=requests+1 WHERE eventId=?', event)
    const meter = family ? 'text' : type
    run('UPDATE totals SET ' + meter + '=' + meter + '+1 WHERE month=?', period)
    const id = run('INSERT INTO calls(time,type,pages) VALUES(?,?,?)', now(), type, pages).lastInsertRowid
    if (!family && gate(type)) alert('绘本月度调用触顶', period, type)
    try {
      // One admitted operation, at most one provider switch. Keep the site budget,
      // owner login, character rules and content validation identical on both paths.
      const firstPlan = type === 'text' && usePlan(apiGate())
      if (type === 'text' || family)
        run('UPDATE generationReceipts SET route=? WHERE eventId=?', firstPlan ? 'plan' : 'api', event)
      const policy = family ? 'api' : planState()?.mode
      const apiAttempt = async () => {
        try {
          return await send(false)
        } catch (error) {
          if (error instanceof ServiceError) {
            if (error.invalidKey) keyRejectedUntil = now() + 15 * 60_000
            if (error.status === 402) {
              run('UPDATE totals SET blocked=1 WHERE month=?', period)
              alert('绘本额度不足，已停止调用', period)
            }
          }
          throw error
        }
      }
      let result
      try {
        result = await (firstPlan ? send(true) : apiAttempt())
      } catch (error) {
        if (type !== 'text' || !(error instanceof ServiceError)) throw error
        if (firstPlan) {
          // Only explicit plan exhaustion authorizes API use. Never retry ambiguous failures.
          if (policy !== 'plan_first' || planState()?.mode !== 'plan_first' || !error.planLimit || apiGate())
            throw error
          run("UPDATE generationReceipts SET route='api' WHERE eventId=?", event)
          result = await apiAttempt()
        } else {
          if (policy !== 'auto' || !planEnabled() || (!error.invalidKey && error.status !== 402)) throw error
          run("UPDATE generationReceipts SET route='plan' WHERE eventId=?", event)
          result = await send(true)
        }
      }
      run('UPDATE calls SET success=1 WHERE rowid=?', id)
      if (type === 'image') run('UPDATE totals SET completedImages=completedImages+1 WHERE month=?', period)
      return result
    } catch (error) {
      if (type === 'image')
        run('INSERT INTO imageReturns VALUES(?,1) ON CONFLICT(month) DO UPDATE SET credits=credits+1', period)
      if (error instanceof ServiceError) throw error
      const code = error?.cause?.code || error?.code
      const timeout =
        ['TimeoutError', 'AbortError'].includes(error?.name) ||
        ['UND_ERR_HEADERS_TIMEOUT', 'UND_ERR_BODY_TIMEOUT', 'ETIMEDOUT'].includes(code)
      const connect = [
        'EAI_AGAIN',
        'UND_ERR_CONNECT_TIMEOUT',
        'ECONNREFUSED',
        'ENETUNREACH',
        'ENOTFOUND',
      ].includes(code)
      const failure = new ServiceError(
        timeout ? 504 : 503,
        timeout ? '生成服务等待超时' : connect ? '无法连接生成服务' : '生成连接中断或响应异常',
      )
      failure.category = timeout ? 'timeout' : connect ? 'connect' : 'network'
      throw failure
    }
  }
  async function plan(device, body, jobId) {
    const family = device.startsWith('family:')
    if (!family) check(quota(device).planReason)
    const invalid = () => new ServiceError(400, '请检查课程主题、年龄和语言')
    if (typeof body.en !== 'boolean' || !['3-4', '5-6', '7'].includes(body.ageGroup)) throw invalid()
    const input = {
      ...(body.edition === edition && body.adaptive === true && body.guided === true && { edition }),
      topic: clean(body.topic, 110),
      goal: clean(body.goal, 110),
      ...(body.adaptive === true && { adaptive: true }),
      ...(body.adaptive === true && body.guided === true && { guided: true }),
      ageGroup: body.ageGroup,
      en: body.en,
    }
    if (!checkedArithmetic(input) || !compatibleAge(input.topic, input.ageGroup))
      throw new ServiceError(400, '请核对年龄或输入一道 20 以内的加减法')
    if (writing >= 4) throw new ServiceError(429, '请稍后再试')
    const today = day()
    const event = beginText(device, 'plan', jobId)
    run('INSERT INTO plans VALUES(?,?,1) ON CONFLICT(device,day) DO UPDATE SET count=count+1', device, today)
    writing++
    try {
      for (const rewrite of [false, true]) {
        try {
          const planResult = await call(
            family ? 'family' : 'text',
            4,
            async (viaPlan) => {
              const requested = family
                ? familyBoard(input)
                : explicitShare(input.topic) || explicitShare(input.goal)
              const data = await provider.generatePlan(input, rewrite, viaPlan, !!jobId, family)
              // An unrequested setting can leak through a model-authored
              // option, hint or follow-up even when the title is on topic.
              if (family) {
                const request = input.topic + ' ' + input.goal
                const result = JSON.stringify(data)
                for (const setting of [
                  /恐龙|\bdinos?(?:aurs?)?\b/i,
                  /火车|列车|高铁|\b(?:trains?|locomotives?)\b/i,
                ]) {
                  if (!setting.test(request) && setting.test(result)) throw invalid()
                }
              }
              const workshop = lessonWorkshop(input)
              if (workshop) return checkedWorkshop(input, workshop, data)
              if (family && requested) return familySharing(input, requested, data)
              const activity = family && familyActivity(input)
              if (activity) {
                const lesson = activity.build(input, data, input.en ? clean : chinese)
                if (!lesson || !validCover(lesson.cover)) throw invalid()
                validateTeaching(lesson.lines, lesson.tasks, lesson.coach, input.en)
                return lesson
              }
              if (
                !Array.isArray(data?.lines) ||
                data.lines.length !== 4 ||
                !Array.isArray(data.tasks) ||
                data.tasks.length !== 2
              )
                throw invalid()
              const lines = data.lines.map((v) => (input.en ? clean(v, 140) : chinese(v, 45)))
              if (lines.some((line) => !(input.en ? /[a-z]/i : /\p{Script=Han}/u).test(line))) throw invalid()
              // Explicit quantities use the same board range as the public setup.
              // The age band still governs the wording and support route.
              const tasks = data.tasks.map((task) =>
                validateTask(
                  task,
                  requested && task?.lab === 'share' && task.target === requested.target
                    ? '5-6'
                    : input.ageGroup,
                  input.adaptive,
                  input.guided,
                ),
              )

              if ((input.adaptive || data.tasks[0].kind) && tasks[0].kind === tasks[1].kind) throw invalid()
              const coach = input.adaptive
                ? validateCoach(data.coach, tasks, input.ageGroup, input.en, input.guided)
                : null
              const lesson = { lines, tasks, ...lessonMeta(data), ...(coach && { coach }) }
              if (input.edition === edition) {
                if (
                  !acceptsDesign(input, { ...data, ...lesson }) ||
                  (requested && data.cover.focus !== requested.object)
                )
                  throw new ServiceError(400, 'AI 返回的内容或封面与主题不符，未保存为课程。')
                const { focus, accent, palette, layout } = data.cover
                Object.assign(lesson, {
                  edition,
                  cover: { focus, accent, palette, layout },
                  illustration: focus,
                  origin: 'model',
                })
              }
              const primary = tasks.find((task) => task.lab === 'share')
              if (input.adaptive && (primary || requested)) {
                const spec = requested || primary
                if (![2, 3, 4].includes(spec.shares) || spec.target < spec.shares || spec.target > 10)
                  throw invalid()
                const checked = verifiedSharing({ ...lesson, scene: data.scene }, spec, input.en, input)
                if (input.edition === edition) {
                  if (
                    !requested &&
                    !/分给|均分|平分|怎么分|share|split|divid|among|evenly|equal/i.test(
                      input.topic + ' ' + input.goal,
                    )
                  )
                    throw invalid()
                  checked.title = lesson.title
                }
                validateTeaching(checked.lines, checked.tasks, checked.coach, input.en)
                return checked
              }
              if (containsCalculation([data?.lines, data?.tasks, data?.coach, data?.title]))
                throw new ServiceError(400, 'AI 返回的内容含未经验证的算式，未保存。')
              // Do not let an unrelated fallback activity insert unchecked sharing advice.
              if (coach?.support.task.lab === 'share') throw invalid()
              if (coach) validateTeaching(lines, tasks, coach, input.en)
              return lesson
            },
            event,
          )
          if (!jobId) settle(event, 'spent')
          return planResult
        } catch (error) {
          if (rewrite || error.status !== 400) throw error
        }
      }
    } catch (error) {
      settle(event, 'returned')
      run('UPDATE plans SET count=count-1 WHERE device=? AND day=?', device, today)
      throw error
    } finally {
      writing--
    }
  }
  async function story(device, body, jobId) {
    const input = validateInput(body)
    const remaining = quota(device)
    check(remaining.reason)
    if (!remaining.textOnly && input.pages > remaining.requestRemaining) check('插画名额不足')
    if (writing >= 4) throw new ServiceError(429, '故事生成繁忙，请稍后再试')
    const id = randomUUID()
    const event = beginText(device, 'story', jobId)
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
          const result = await call(
            'text',
            input.pages,
            async (viaPlan) => {
              const raw = await provider.generateStory(input, rewrite, viaPlan, !!jobId)
              return {
                title: chinese(raw?.title, 24),
                english: raw?.english ? clean(raw.english, 80) : undefined,
                character: characterCard(raw?.character, input),
                scenes: validateScenes(raw?.scenes, input),
              }
            },
            event,
          )
          run('UPDATE books SET character=? WHERE id=?', result.character, id)
          settle(event, 'spent')
          return { storyId: id, title: result.title, english: result.english, scenes: result.scenes }
        } catch (error) {
          if (error.status !== 400) throw error
          if (rewrite) throw new ServiceError(422, '故事未通过适龄检查，请换个想法再试')
        }
      }
    } catch (error) {
      settle(event, 'returned')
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
  const version = (id, i) => statSync(file(id, i), { throwIfNoEntry: false })?.mtimeMs || 0
  function assets(device) {
    return db
      .prepare(
        'SELECT id,day,pages FROM books WHERE device=? AND character IS NOT NULL ORDER BY day DESC,rowid DESC',
      )
      .all(device)
      .map((book) => ({
        ...book,
        images: Array.from({ length: book.pages }, (_, i) => existsSync(file(book.id, i))).filter(Boolean)
          .length,
        running: active.has(book.id),
      }))
  }
  function erase(device, { storyId, confirm }) {
    if (confirm !== true || typeof storyId !== 'string' || !/^[a-f0-9-]{36}$/.test(storyId))
      throw new ServiceError(400, '请确认需要删除的绘本')
    const book = owned(device, storyId)
    if (active.has(storyId)) throw new ServiceError(409, '正在绘制，请先暂停并等待当前页完成')
    // Deleting private content must not bypass the owner's daily/monthly quotas.
    run('BEGIN IMMEDIATE')
    try {
      run(
        'INSERT INTO removed(device,day,count) VALUES(?,?,1) ON CONFLICT(device,day) DO UPDATE SET count=count+1',
        device,
        book.day,
      )
      run('DELETE FROM books WHERE id=? AND device=?', storyId, device)
      rmSync(join(images, storyId), { recursive: true, force: true })
      run('COMMIT')
    } catch (error) {
      run('ROLLBACK')
      throw error
    }
    notices.delete(storyId)
    return { erased: true }
  }
  function pause(device, { storyId, cancel }) {
    owned(device, storyId)
    if (active.has(storyId)) paused.add(storyId)
    if (cancel === true) controllers.get(storyId)?.abort()
    return progress(device, storyId)
  }
  function progress(device, id) {
    const book = owned(device, id)
    return {
      running: active.has(id),
      started: !!book.sceneHash,
      pausing: paused.has(id),
      currentPage: currentPages.get(id) ?? null,
      versions: Array.from({ length: book.pages }, (_, i) => version(id, i)),
      message: notices.get(id) || '',
      urls: Array.from({ length: book.pages }, (_, i) =>
        existsSync(file(id, i)) ? '/storybook-images/' + id + '/' + i + '.png' : '',
      ),
    }
  }
  async function illustrate(book, scenes, indices, signal, correction, notes) {
    mkdirSync(join(images, book.id), { recursive: true })
    let useReference = true
    for (const index of indices) {
      if (paused.has(book.id)) break
      currentPages.set(book.id, index)
      for (let attempt = 0; attempt < 2; attempt++) {
        if (paused.has(book.id)) break
        try {
          const first = file(book.id, 0)
          const reference = useReference && existsSync(first) ? readFileSync(first) : undefined
          check(gate())
          const event = reserve(
            book.device,
            correction || existsSync(file(book.id, index)) ? 'redraw' : 'image',
            index + 1,
          )
          await call(
            'image',
            1,
            async () => {
              const bytes = await provider.generateImage({
                signal,
                correction: correction || notes[index],
                page: index + 1,
                constraints: pageConstraints(scenes, index, book.character),
                style: book.style,
                character: book.character,
                scene: scenes[index],
                reference,
              })
              signal.throwIfAborted()
              const path = file(book.id, index)
              try {
                writeFileSync(path + '.part', bytes)
                renameSync(path + '.part', path)
              } catch {
                throw new ServiceError(507, '图片保存失败，请稍后继续')
              }
            },
            event,
          ).then(
            () => settle(event, 'spent'),
            (error) => {
              settle(event, signal.aborted ? 'cancelled' : 'returned')
              throw error
            },
          )
          break
        } catch (error) {
          if (signal.aborted) throw new ServiceError(409, '已取消，已完成的插画仍保留')
          if (error.status === 507) throw error
          if (error.status === 415) useReference = false
          if ([402, 429].includes(error.status) || gate()) throw error
          if (attempt === 1) {
            notices.set(book.id, '第 ' + (index + 1) + ' 页重试后仍失败，可单页续画。' + error.message)
            if (error.status === 503) throw error
          }
        }
      }
    }
  }
  function start(
    device,
    { storyId, scenes, style, page, redraw = false, expectedVersion, correction, notes },
  ) {
    const book = owned(device, storyId)
    if (
      style !== book.style ||
      typeof redraw !== 'boolean' ||
      (redraw && page === undefined) ||
      (page !== undefined && (!Number.isInteger(page) || page < 0 || page >= book.pages))
    )
      throw new ServiceError(400, '画风或页码无效')
    const safe = validateScenes(scenes, book)
    if (notes !== undefined && (!Array.isArray(notes) || notes.length !== book.pages))
      throw new ServiceError(400, '逐页画面要求与页数不符')
    const directions = (notes || []).map((note) => (note ? clean(note, 120) : ''))
    // Prior releases hashed the NFKC version of the text, including punctuation.
    // Check both representations to keep partially illustrated old drafts resumable.
    const hash = digest(JSON.stringify(safe))
    const legacyHash = book.sceneHash && digest(JSON.stringify(validateScenes(scenes, book, true)))
    if (book.sceneHash && book.sceneHash !== hash && book.sceneHash !== legacyHash)
      throw new ServiceError(409, '开始绘制后不能更换故事内容')
    const status = progress(device, storyId)
    if (status.running) return status
    if (redraw && (!status.urls[page] || expectedVersion !== status.versions[page]))
      throw new ServiceError(409, '插图已变化，请刷新后确认要重绘的页码')
    const missing = status.urls
      .map((_, i) => i)
      .filter((i) => (redraw ? i === page : !status.urls[i] && (page === undefined || page === i)))
    if (!missing.length) return status
    check(gate())
    if (active.size >= 3) throw new ServiceError(429, '绘制繁忙，请稍后继续')
    if (!book.sceneHash) run('UPDATE books SET sceneHash=? WHERE id=?', hash, storyId)
    notices.delete(storyId)
    const direction = redraw && correction ? clean(correction, 120) : ''
    const controller = new AbortController()
    controllers.set(storyId, controller)
    const job = illustrate(book, safe, missing, controller.signal, direction, directions)
      .catch((error) => {
        notices.set(storyId, error instanceof ServiceError ? error.message : '图片保存失败，请稍后继续')
      })
      .finally(() => {
        controllers.delete(storyId)
        active.delete(storyId)
        paused.delete(storyId)
        currentPages.delete(storyId)
      })
    active.set(storyId, job)
    return progress(device, storyId)
  }
  return {
    // Local Unix socket only. No identifiers or credentials in maintenance checks.
    runProbe,
    familyIdentity,
    familySync,
    familyStatus,
    submit,
    jobStatus,
    health() {
      return {
        configured: env.STORYBOOK_ENABLED === 'yes' && (!!env.OPENAI_API_KEY || planEnabled()),
        ...(planState() && {
          ownerPlanReady: !!planState().ready,
          usingPlan: usePlan(apiGate()),
        }),
        textAvailable: !gate('text'),
        imageAvailable: !gate(),
        busy: !!(active.size || writing || probing),
      }
    },
    story,
    plan,
    pause,
    erase,
    assets,
    start,
    progress,
    quota,
    publicLimits,
    totals,
    async close() {
      clearInterval(timer)
      clearInterval(expiry)
      await Promise.all([...active.values(), ...textJobs])
      db.close()
    },
  }
}
