import { existsSync, readFileSync, writeFileSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { ServiceError } from './provider.mjs'

const derive = promisify(scrypt)
const ttl = 8 * 3600
const windowMs = 15 * 60000
export async function ownerHash(password, salt) {
  return derive(password, Buffer.from(salt, 'hex'), 64, { N: 32768, r: 8, p: 3, maxmem: 67108864 })
}

// A single provisioned account. No sign-up, no client-supplied role or identity.
export function ownerSessions({ owner, root, env, now = Date.now }) {
  const sessions = new Map(),
    attempts = new Map()
  const origin = env.SITE_ORIGIN
  const name = origin ? '__Host-kb_owner' : 'kb_owner'
  const configured =
    owner &&
    typeof owner.username === 'string' &&
    owner.username.length > 0 &&
    /^[a-f0-9]{48}$/.test(owner.salt) &&
    /^[a-f0-9]{128}$/.test(owner.hash)
  // The unit's provisioned credential is read-only. A site-local change survives a
  // restart. Provisioning a fresh salt outside the app is the recovery procedure.
  const destination = root && join(root, 'owner-override.json')
  let credential = owner
  if (configured && destination && existsSync(destination)) {
    const saved = JSON.parse(readFileSync(destination, 'utf8'))
    if (saved.seed === owner.salt && saved.username === owner.username) {
      if (!/^[a-f0-9]{48}$/.test(saved.salt) || !/^[a-f0-9]{128}$/.test(saved.hash))
        throw new Error('Invalid owner credential file')
      credential = saved
    }
  }
  let busy = 0,
    changing = false
  function guard(req) {
    const host = req.headers.host
    const local = /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)
    const expected = origin || 'http://' + host
    if (
      (!origin && !local) ||
      (origin && 'https://' + host !== origin) ||
      (req.headers.origin && req.headers.origin !== expected) ||
      (origin && req.method === 'POST' && req.headers.origin !== origin) ||
      ['same-site', 'cross-site'].includes(req.headers['sec-fetch-site'])
    )
      throw new ServiceError(403, '请从本站进入')
    const token = req.headers.cookie
      ?.split(';')
      .map((s) => s.trim())
      .find((s) => s.startsWith(name + '='))
      ?.slice(name.length + 1)
    if (token && sessions.get(token) > now()) return token
    if (token) sessions.delete(token)
    return null
  }
  function cookie(res, token) {
    res.setHeader(
      'Set-Cookie',
      name +
        '=' +
        token +
        '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' +
        (token ? ttl : 0) +
        (origin ? '; Secure' : ''),
    )
  }
  async function verify(req, body) {
    if (!configured) throw new ServiceError(503, '站长登录暂未配置')
    const ip = (origin && req.headers['x-real-ip']) || req.socket.remoteAddress
    for (const [k, v] of attempts) if (v.until <= now()) attempts.delete(k)
    const meter = attempts.get(ip) || { count: 0, until: now() + windowMs }
    if (meter.count >= 6 || busy >= 2 || attempts.size > 3000) throw new ServiceError(429, '请稍后再试')
    attempts.set(ip, meter)
    meter.count++
    const password = typeof body.password === 'string' && body.password.length <= 256 ? body.password : ''
    busy++
    try {
      const snapshot = credential
      const hash = await ownerHash(password, snapshot.salt)
      if (
        !timingSafeEqual(hash, Buffer.from(snapshot.hash, 'hex')) ||
        snapshot !== credential ||
        body.username !== owner.username ||
        !password
      )
        throw new ServiceError(401, '账号或密码错误')
    } finally {
      busy--
    }
    attempts.delete(ip)
  }
  async function login(req, res, body) {
    await verify(req, body)
    if (changing) throw new ServiceError(409, '正在更改密码，请稍后重试')
    for (const [token, expiry] of sessions) if (expiry <= now()) sessions.delete(token)
    if (sessions.size >= 5) sessions.delete(sessions.keys().next().value)
    const token = randomBytes(32).toString('base64url')
    sessions.set(token, now() + ttl * 1000)
    cookie(res, token)
    return token
  }
  function logout(token, res) {
    sessions.delete(token)
    cookie(res, '')
  }
  async function password(req, res, body, token) {
    if (!destination || !token || !(sessions.get(token) > now())) throw new ServiceError(401, '请重新登录')
    const { password, currentPassword } = body
    if (
      typeof password !== 'string' ||
      password.trim().length < 12 ||
      password.length > 256 ||
      password === currentPassword
    )
      throw new ServiceError(400, '请设置不同的新密码，至少 12 个字符')
    if (changing) throw new ServiceError(409, '正在更改密码')
    changing = true
    try {
      await verify(req, { username: owner.username, password: currentPassword })
      const salt = randomBytes(24).toString('hex')
      const updated = {
        username: owner.username,
        seed: owner.salt,
        salt,
        hash: (await ownerHash(password, salt)).toString('hex'),
      }
      if (!(sessions.get(token) > now())) throw new ServiceError(401, '请重新登录')
      const temp = destination + '.' + randomBytes(12).toString('hex')
      try {
        writeFileSync(temp, JSON.stringify(updated), { mode: 0o600, flag: 'wx', flush: true })
        renameSync(temp, destination)
      } finally {
        rmSync(temp, { force: true })
      }
      credential = updated
      sessions.clear()
      cookie(res, '')
      return { authenticated: false, changed: true }
    } finally {
      changing = false
    }
  }
  return { guard, login, logout, password }
}
