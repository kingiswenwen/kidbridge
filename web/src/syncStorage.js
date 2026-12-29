import { cleanReport, readLearning, readSettings, settingKey, profileKey } from './learning.js'
import { courseKey, validLesson } from './guide.js'
import { currentLesson } from './contentPolicy.js'
import { progressKey } from './courseProgress.js'
import { motifOf, workshopTopic } from '../../server/taskBrief.mjs'
import { request } from './catalog.js'

export const linkKey = (i) => 'kb-sync-v1-' + i
const id = (v) => typeof v === 'string' && /^[a-f0-9-]{36}$/.test(v)
const bytes = new TextEncoder()
const encode = (arr) => btoa(String.fromCharCode(...arr))
const decode = (value) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0))
const digest = async (data) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')
export const newCode = () =>
  encode(crypto.getRandomValues(new Uint8Array(32)))
    .replaceAll('/', '_')
    .replaceAll('+', '-')
    .slice(0, 43)
export async function channel(code) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(code)) throw Error('code')
  const raw = decode(code.replaceAll('_', '/').replaceAll('-', '+') + '=')
  if (encode(raw).slice(0, 43) !== code.replaceAll('_', '/').replaceAll('-', '+')) throw Error('code')
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt'])
  const access = await digest(raw)
  return {
    access,
    async seal(value) {
      const iv = crypto.getRandomValues(new Uint8Array(12))
      const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes.encode(value))
      if (data.byteLength > 17500) throw Error('size')
      return encode([...iv, ...new Uint8Array(data)])
    },
    async open(payload) {
      const data = decode(payload)
      return JSON.parse(
        new TextDecoder().decode(
          await crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.slice(0, 12) }, key, data.slice(12)),
        ),
      )
    },
  }
}

function cursor(v) {
  if (v?.kind !== 'coach' || !Number.isInteger(v.page) || v.page < 0 || v.page > 4) return null
  const stages = (k) => ['first', 'practice', 'test'].filter((s) => Array.isArray(v[k]) && v[k].includes(s))
  return {
    kind: 'coach',
    page: v.page,
    support: v.support === true,
    applying: v.applying === true,
    completed: stages('completed'),
    skipped: stages('skipped'),
    ...(id(v.ref) && { ref: v.ref }),
  }
}
// Only reviewed, playable family lessons. No original question, notes, images,
// owner items, or unreviewed drafts in the encrypted envelope.
function approved(b) {
  if (
    !b?.familyTrial ||
    b.ready !== true ||
    !id(b.id) ||
    !id(b.generationId) ||
    !validLesson(b) ||
    !currentLesson(b)
  )
    return null
  const result = {}
  for (const key of [
    'id',
    'generationId',
    'createdAt',
    'index',
    'mode',
    'en',
    'ageYears',
    'older',
    'art',
    'cover',
    'motif',
    'origin',
    'edition',
    'coach',
    'lines',
    'tasks',
    'title',
    'illustration',
    'teachingStyle',
    'firstTool',
  ])
    if (b[key] !== undefined) result[key] = b[key]
  return {
    ...result,
    familyTrial: true,
    oneSentence: true,
    ready: true,
    topic: b.tasks[0].workshop ? workshopTopic(b.tasks[0].workshop, b.en) : b.title,
    custom: '',
  }
}
function shareRow(r) {
  const row = cleanReport(r)
  if (!row) throw Error('record')
  delete row.wrong
  delete row.skipSavedInterest
  return row
}
export function snapshot(storage, i) {
  // A free-form interest goal stays on this device, just like parent notes.
  const { age, interest } = readSettings(storage)[i]
  const profile = { age, interest }
  const rows = readLearning(storage)[i].map(shareRow)
  const library = JSON.parse(storage.getItem(courseKey) || '[]')
  let last = 0,
    lesson = null,
    position = null
  for (const b of library) {
    if (!b?.familyTrial || !b.ready) continue
    const v = JSON.parse(storage.getItem(progressKey(b, i)) || 'null')
    const at = v?.updated || b.createdAt || 1
    if (at <= last || !cursor(v)) continue
    const item = approved(b)
    if (!item || !currentLesson(item)) continue
    last = at
    lesson = item
    position = cursor(v)
  }
  return { profile, rows, lesson, position }
}
function prepare(storage, i, data) {
  const settings = readSettings(storage),
    records = readLearning(storage)
  if (!Array.isArray(data.rows) || data.rows.length > 5 || !data.profile) throw Error('record')
  // A remote change cannot supply a free-form goal. Drop the local goal if
  // the setting was removed or the text still names the previous setting.
  const prior = settings[i]
  const stale =
    prior.interest !== data.profile.interest &&
    (!data.profile.interest || motifOf(prior.interestGoal) === prior.interest)
  settings[i] = {
    age: data.profile.age,
    interest: data.profile.interest,
    interestGoal: stale ? '' : prior.interestGoal,
  }
  const checked = readSettings({ getItem: () => JSON.stringify(settings) })
  const local = records[i]
  records[i] = data.rows.map((r) => {
    const clean = shareRow(r)
    const old = local.find((x) => x.ref && x.ref === clean.ref)
    if (old?.skipSavedInterest) clean.skipSavedInterest = true
    return old?.wrong ? cleanReport({ ...clean, wrong: old.wrong }) : clean
  })
  const changes = [
    [settingKey, JSON.stringify(checked)],
    [profileKey, JSON.stringify(records)],
  ]
  if (data.lesson) {
    const b = approved(data.lesson),
      v = cursor(data.position)
    if (!b || !v || !currentLesson(b)) throw Error('invalid lesson')
    const library = JSON.parse(storage.getItem(courseKey) || '[]')
    const prev = library.find((x) => x?.id === b.id)
    if (prev && (!prev.familyTrial || prev.generationId !== b.generationId)) throw Error('conflict')
    if (!prev) changes.push([courseKey, JSON.stringify([b, ...library])])
    changes.push([progressKey(b, i), JSON.stringify({ ...v, updated: Date.now() })])
  }
  return changes
}
function commit(storage, changes) {
  const undo = []
  try {
    for (const [key, value] of changes) {
      undo.push([key, storage.getItem(key)])
      storage.setItem(key, value)
    }
  } catch (e) {
    for (const [key, value] of undo.reverse())
      value === null ? storage.removeItem(key) : storage.setItem(key, value)
    throw e
  }
}
export function linked(i, storage) {
  try {
    return JSON.parse((storage ?? localStorage).getItem(linkKey(i)) || 'null')
  } catch {
    return null
  }
}
// Revisions protect offline edits. A stale peer cannot recreate a deleted
// cloud copy. Only a fresh, explicitly requested code may create one.
export async function exchange(
  i,
  mode,
  code = '',
  storage = localStorage,
  send = (body) => request('family/sync', body, 12000),
) {
  const previous = linked(i, storage)
  if (mode === 'disconnect') {
    storage.removeItem(linkKey(i))
    return
  }
  const pin = previous?.code || code
  const ch = await channel(pin)
  const initial = JSON.stringify(snapshot(storage, i))
  const hash = await digest(bytes.encode(initial))
  const check = () => {
    if (
      JSON.stringify(linked(i, storage)) !== JSON.stringify(previous) ||
      JSON.stringify(snapshot(storage, i)) !== initial
    )
      throw Error('changed')
  }
  if (mode === 'delete') {
    if (!previous) throw Error('code')
    await send({ action: 'delete', access: ch.access, version: previous.version })
    if (linked(i, storage)?.code === pin) storage.removeItem(linkKey(i))
    return
  }
  const create = mode === 'create',
    join = mode === 'join'
  if ((create || join) === !!previous) throw Error('changed')
  if (join) {
    const { rows, profile, lesson } = JSON.parse(initial)
    if (
      rows.length ||
      profile.age ||
      profile.interest ||
      lesson ||
      [0, 1, 2].some((n) => linked(n, storage)?.code === pin)
    )
      throw Error('occupied')
  }
  const dirty = previous && previous.hash !== hash
  if (mode === 'background' && !dirty) return
  let latest
  if (!create) {
    latest = await send({ action: 'read', access: ch.access })
    if (previous && latest.version !== previous.version && dirty && mode !== 'pull' && mode !== 'push')
      throw Error('conflict')
    if (!dirty && previous?.version === latest.version) return
  }
  if (create || mode === 'push' || (dirty && mode !== 'pull')) {
    const payload = await ch.seal(initial)
    check()
    const result = await send({
      action: create ? 'create' : 'write',
      access: ch.access,
      version: latest?.version,
      payload,
    })
    if (JSON.stringify(linked(i, storage)) !== JSON.stringify(previous)) throw Error('changed')
    storage.setItem(linkKey(i), JSON.stringify({ code: pin, version: result.version, hash }))
    return
  }
  const data = await ch.open(latest.payload)
  const changes = prepare(storage, i, data)
  const overlay = new Map(changes)
  const next = JSON.stringify(snapshot({ getItem: (k) => overlay.get(k) ?? storage.getItem(k) }, i))
  const nextHash = await digest(bytes.encode(next))
  check()
  commit(storage, [
    ...changes,
    [linkKey(i), JSON.stringify({ code: pin, version: latest.version, hash: nextHash })],
  ])
  return true
}
