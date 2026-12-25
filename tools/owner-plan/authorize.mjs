// Run locally. This operator panel is never installed on either website.
import { readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { randomBytes } from 'node:crypto'
import { spawn } from 'node:child_process'
import { attempt, exchange, PlanFault } from './identity.mjs'

const file = process.argv[2]
if (!file || statSync(file).mode & 0o077) throw Error('Use a private connection file (0600).')
const machines = JSON.parse(readFileSync(file, 'utf8'))
const items = [
  {
    id: 'family-cn',
    title: '彩虹桥 · 国内站',
    profile: 'family',
    region: 'cn',
    name: 'KidBridge Owner',
    detail: '站长本人的备课和绘本文字',
  },
  {
    id: 'life-cn',
    title: '省着过 · 管理员',
    profile: 'life',
    region: 'cn',
    name: 'Shengzheguo Owner',
    detail: '仅限指定管理员本人发起的任务',
  },
  {
    id: 'family-en',
    title: '彩虹桥 · 国际站',
    profile: 'family',
    region: 'en',
    name: 'KidBridge Owner',
    detail: '独立部署的英文站，不与国内共享凭据',
  },
].filter((x) => machines[x.region])
const csrf = randomBytes(32).toString('hex')
const links = new Map()
const attempts = new Map(),
  toImport = new Map()
const policy = 'https://chatgpt.com/settings/usage'
const fail = {
  bad_input: '请返回授权首页并刷新，再点对应的登录按钮。',
  bad_origin: '当前窗口没有传递本机来源。请从 Chrome 地址栏进入本机授权首页。',
  outdated_form: '授权页已更新。请点下面的链接回到首页，再重新点击登录。',
  plan_unavailable: '订阅模型列表暂不可用，已保留本次登录，请点重试安全传送。',
  consent_declined: '这次没有授权。原有连接保持不变。',
  authorization_invalid: '授权已过期或校验未通过，请重新登录。',
  permission_missing: '未授予订阅使用权限。请在 OpenAI 授权时允许使用套餐。',
  reconnect: '登录已失效，请重新授权。',
  account_mismatch: '请使用原来的 ChatGPT 账号和工作区。',
  not_linked: '等待你授权',
  access_denied: '账号或服务地区不允许使用，请检查 OpenAI 账户权限。',
  plan_limit: '已达使用上限，额度恢复后请点恢复。',
  plan_paused: '订阅暂时不可用。',
  catalog_unavailable: '未获取到可选模型。',
  unavailable_model: '模型当前不可用，请选择其他模型。',
  authorization_unavailable: '授权服务没有完成请求，请稍后重试。',
  control_unavailable: '暂时无法连接服务器。',
}
function connect(item, action = 'status', body = {}) {
  const target = machines[item.region]
  if (
    !/^[A-Za-z0-9.-]+$/.test(target.hostname) ||
    !['status', 'link', 'resume', 'disconnect'].includes(action)
  )
    throw new PlanFault('bad_input')
  const cmd =
    'test "$(hostname)" = ' +
    target.hostname +
    ' && /usr/bin/python3 -B /opt/owner-plan/current/control.py ' +
    item.profile +
    ' ' +
    action
  return new Promise((resolve, reject) => {
    const child = spawn('ssh', [...target.args, cmd], {
      stdio: ['pipe', 'pipe', 'ignore'],
      timeout: 58000,
    })
    let data = ''
    const problem = () => reject(new PlanFault('control_unavailable'))
    child.on('error', problem)
    child.stdout.on('data', (b) => {
      data += b
      if (data.length > 131072) child.kill()
    })
    child.once('close', (code) => {
      if (code !== 0) return problem()
      try {
        const value = JSON.parse(data)
        if (value.error) return reject(new PlanFault(value.error))
        if (typeof value.connected !== 'boolean') return problem()
        resolve(value)
      } catch {
        problem()
      }
    })
    child.stdin.on('error', problem)
    child.stdin.end(JSON.stringify(body))
  })
}
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
const form = (i, act, children) =>
  '<form method="post" action="/' +
  act +
  '/' +
  i.id +
  '"><input type="hidden" name="csrf" value="' +
  csrf +
  '">' +
  children +
  '</form>'
const button = (s, css = '') => '<button class="' + css + '">' + s + '</button>'
const html = (body) =>
  '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>个人 AI 备用授权</title><style>body{font:16px/1.6 system-ui;color:#132921;background:#f3f6f2;padding:5vh 20px;max-width:760px;margin:auto}h1{font-size:32px;letter-spacing:-1px;margin:8px 0}h2{font-size:20px;line-height:1.4;margin:0}p{color:#53635c;margin:6px 0 15px}small,a,b{color:#096144}article{background:white;border:1px solid #dbe4dd;border-radius:18px;margin-top:16px;padding:22px;display:flex;align-items:center;gap:14px;flex-wrap:wrap}section{flex:auto}form{margin:0}button,select,.authorize{font:500 15px system-ui;padding:13px 20px;border:0;border-radius:24px;background:#131615;color:white;cursor:pointer}select,.quiet{background:#f0f4f1;color:#1d4338}a{display:inline-block;margin:15px 14px 0 0}aside{padding:18px;background:#e3f2e7;border-radius:10px;margin:15px 0}details{width:100%}summary{cursor:pointer}form{display:inline-flex;gap:8px;flex-wrap:wrap;margin:5px 0}select{max-width:250px}.authorize{margin:0;text-decoration:none}.authorize:focus-visible,button:focus-visible{outline:3px solid #17a570}</style><main><small>仅此电脑 · 站长工具</small>' +
  body +
  '</main></html>'
let origin
async function list(res, notice = '') {
  const cards = await Promise.all(
    items.map(async (i) => {
      let s
      try {
        s = await connect(i)
      } catch {
        s = { reason: 'control_unavailable' }
      }
      const retry = toImport.has(i.id)
      for (const [k, v] of links) if (v.until <= Date.now()) links.delete(k)
      while (links.size >= 100) links.delete(links.keys().next().value)
      const ticket = randomBytes(24).toString('base64url')
      links.set(ticket, { item: i, until: Date.now() + 120 * 60_000 })
      const start =
        '<a class="authorize" rel="noreferrer" href="/begin/' +
        i.id +
        '/' +
        ticket +
        '">Continue with ChatGPT</a>'
      const options = (s.models || [])
        .map(
          (m) =>
            '<option value="' +
            esc(m.slug) +
            '" ' +
            (s.model === m.slug ? 'selected' : '') +
            '>' +
            esc(m.label) +
            '</option>',
        )
        .join('')
      return (
        '<article><section><h2>' +
        i.title +
        '</h2><p>' +
        i.detail +
        '</p><b>' +
        esc(s.ready ? '订阅备用已就绪' : fail[s.reason] || '等待确认') +
        '</b> ' +
        esc(s.email || '') +
        '</section>' +
        (retry ? form(i, 'retry', button('重试安全传送')) : !s.connected ? start : '') +
        (s.connected
          ? '<details><summary>' +
            esc(s.model) +
            ' · 管理连接</summary>' +
            form(
              i,
              'resume',
              '<select name="model">' + options + '</select>' + button('保存并恢复', 'quiet'),
            ) +
            start +
            '<br>' +
            form(
              i,
              'disconnect',
              '<label><input type="checkbox" name="agree" required>确认断开</label>' +
                button('断开授权', 'quiet'),
            ) +
            '</details>'
          : '') +
        '</article>'
      )
    }),
  )
  res.end(
    html(
      '<h1>个人 AI 备用授权</h1><p>正常请求先使用原有 API。密钥缺失、失效或额度用尽时，符合条件的本人请求将使用你的 ChatGPT 套餐或可用点数。其他用户不会使用你的套餐。插画和向量检索仍依赖 API。</p>' +
        (notice ? '<aside>' + esc(notice) + '</aside>' : '') +
        cards.join('') +
        '<a href="/">刷新状态</a><a href="' +
        policy +
        '" rel="noreferrer" target="_blank">管理 ChatGPT 用量 ↗</a><p>请逐项授权。凭据通过 SSH 只发送给对应服务器，授权页不会显示密钥。</p>',
    ),
  )
}
async function send(i, grant, res) {
  toImport.set(i.id, grant)
  await connect(i, 'link', { grant })
  toImport.delete(i.id)
  console.log('linked', i.id)
  res.writeHead(303, { location: '/ready/' + i.id })
  res.end()
}
async function serve(req, res) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Referrer-Policy', 'same-origin')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self' https://auth.openai.com https://chatgpt.com https://accounts.google.com",
  )
  if ('http://' + req.headers.host !== origin) throw new PlanFault('bad_input')
  const u = new URL(req.url, origin)
  if (u.origin !== origin) throw new PlanFault('bad_input')
  if (req.method === 'GET' && u.pathname === '/') return list(res)
  if (req.method === 'GET' && u.pathname === '/auth/callback') {
    const state = u.searchParams.get('state')
    const pending = attempts.get(state)
    if (!pending) throw new PlanFault('authorization_invalid')
    attempts.delete(state)
    console.log('received callback', pending.i.id, u.searchParams.has('error') ? 'denied' : 'exchange')
    const grant = await exchange(pending.a, u.searchParams)
    return send(pending.i, grant, res)
  }
  const [, op, id] = u.pathname.split('/')
  const i = items.find((x) => x.id === id)
  if (!i) {
    res.statusCode = 404
    return res.end()
  }
  if (op === 'start' && req.method === 'POST') {
    res.writeHead(303, { location: '/' })
    return res.end()
  }
  if (req.method === 'GET' && op === 'begin') {
    const idKey = u.pathname.split('/')[3]
    const ticket = links.get(idKey)
    if (!ticket || ticket.item !== i || ticket.until <= Date.now()) throw new PlanFault('outdated_form')
    links.delete(idKey)
    const s = await connect(i)
    for (const [key, p] of attempts) if (p.a.expires <= Date.now()) attempts.delete(key)
    const a = attempt({ host: s.host, prior: s.prior, name: i.name, redirect: origin + '/auth/callback' })
    attempts.set(a.state, { i, a })
    console.log('redirecting to OpenAI', id)
    res.writeHead(303, { location: a.url })
    return res.end()
  }
  if (req.method === 'GET' && op === 'ready') {
    if (!(await connect(i)).ready) return list(res)
    return res.end(
      html(
        '<h1>' +
          i.title +
          ' 已授权</h1><p>符合条件的个人请求可以使用你的 ChatGPT 套餐。可随时在设置里查看用量或断开连接。</p><a href="/">知道了，查看其他授权</a><a href="' +
          policy +
          '">管理用量</a>',
      ),
    )
  }
  if (
    req.method !== 'POST' ||
    req.headers.origin !== origin ||
    !req.headers['content-type']?.startsWith('application/x-www-form-urlencoded')
  )
    throw new PlanFault('bad_origin')
  let input = ''
  for await (const b of req) {
    input += b
    if (input.length > 2048) throw new PlanFault('bad_input')
  }
  const formData = new URLSearchParams(input)
  if (formData.get('csrf') !== csrf) throw new PlanFault('outdated_form')
  if (op === 'retry' && toImport.has(id)) return send(i, toImport.get(id), res)
  if (op === 'resume') {
    await connect(i, 'resume', { model: formData.get('model') })
    return list(res, '已核实模型并恢复备用。')
  }
  if (op === 'disconnect' && formData.has('agree')) {
    toImport.delete(i.id)
    for (const [k, v] of attempts) if (v.i === i) attempts.delete(k)
    const result = await connect(i, 'disconnect')
    return list(
      res,
      result.revoked ? '授权已断开。' : '本机凭据已移除。请在 ChatGPT 设置中确认远程授权已撤销。',
    )
  }
  throw new PlanFault('bad_input')
}
const server = createServer((req, res) =>
  serve(req, res).catch((e) => {
    const code = e instanceof PlanFault ? e.code : 'control_unavailable'
    console.log(
      'local action',
      Object.hasOwn(fail, code) ? code : 'unavailable',
      e instanceof PlanFault ? 'handled' : 'transport',
    )
    if (!res.headersSent) res.statusCode = 400
    res.end(
      html(
        '<h1>授权暂未完成</h1><p>' +
          esc(fail[code] || '服务暂时不可用，请刷新后重试。') +
          '</p><a href="/">返回授权页面</a>',
      ),
    )
  }),
)
server.listen(Number(process.env.OWNER_PLAN_LOCAL_PORT || 0), '127.0.0.1', () => {
  origin = 'http://127.0.0.1:' + server.address().port
  console.log(origin + '/')
})
