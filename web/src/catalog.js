export { featured } from './pictureBooks.js'
export const title = (item, en) => item.localTitle || (en && item.english ? item.english : item.title)
export const aiEnabled = import.meta.env?.VITE_KB_AI === 'on'
const localRoutes = new Set(['session', 'login', 'logout', 'password', 'erase', 'assets'])

export async function request(path, body, timeout = 110000) {
  if (!aiEnabled && !localRoutes.has(path)) throw new Error('offline')
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeout)
  try {
    const response = await fetch('/api/storybook/' + path, {
      cache: 'no-store',
      // Small job envelopes can finish reaching the server during reload.
      // Restoration itself performs GET only.
      keepalive: body !== undefined && ['jobs', 'images', 'ack', 'family/jobs', 'family/ack'].includes(path),
      credentials: 'same-origin',
      redirect: 'error',
      signal: controller.signal,
      ...(body !== undefined
        ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
        : {}),
    })
    if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('offline')
    const data = await response.json()
    if (!response.ok) {
      if (response.status === 401 && path !== 'login' && path !== 'password')
        window.dispatchEvent(new Event('kb-expired'))
      throw Object.assign(new Error(data.message || 'offline'), {
        status: response.status,
        retryAfter: response.headers.get('retry-after'),
      })
    }
    return data
  } finally {
    clearTimeout(timeoutId)
  }
}
export function problemText(err, t) {
  if (err?.status === 401) return t('登录已过期，请重新登录。', 'Please sign in again.')
  if (err?.name === 'AbortError' || err?.name === 'TimeoutError')
    return t(
      '等待超时。请先查看已有进度，再决定是否重试。',
      'Request timed out. Check progress before trying again.',
    )
  if (err?.name === 'QuotaExceededError' || err?.name === 'SecurityError')
    return t(
      '无法写入本机浏览器，请检查存储权限和空间。',
      'Check your browser’s storage permissions and available space.',
    )
  if (err?.status === 400 && err.message?.startsWith('AI 返回的内容'))
    return t(err.message, 'The AI response or cover did not match the topic. No lesson was saved.')
  if (err?.status === 400 || err?.status === 413 || err?.status === 422)
    return t(
      err.message,
      'Check the length, page count and child-friendly wording. Leave out personal details.',
    )
  if (err?.status === 404)
    return t(
      '服务端找不到这份草稿。已保存的本机文字仍可查看。',
      'This draft is no longer on the server. You can still view the saved text.',
    )
  if (err?.status === 409)
    return t(err.message, 'The draft changed or is busy. Check the current version first.')
  if (err?.status === 429 || err?.status === 402) return reasonText(err.message, t)
  if (err?.status === 504)
    return t(
      '等待模型响应超时，为避免重复扣次，未自动重发。',
      'The model timed out. No automatic replay to avoid duplicate usage.',
    )
  if (err?.status === 503)
    return t(
      err.message === 'offline' ? '服务暂不可用。' : err.message,
      'The service is temporarily unavailable. Try again later.',
    )
  return t('暂时无法连接，请检查网络后再试。', 'Could not connect. Check your network and try again.')
}
export function reasonText(msg, t) {
  if (!msg) return ''
  if (/ChatGPT 订阅已达/.test(msg))
    return t('ChatGPT 套餐已达用量上限，请查看用量。', 'ChatGPT plan usage limit reached. Check your usage.')
  if (/授权 ChatGPT/.test(msg))
    return t('请在站长工具重新连接 ChatGPT。', 'Reconnect ChatGPT in your owner tools.')
  if (/插画需要可用/.test(msg))
    return t(
      '插画等待 API 恢复，文字草稿可以保留。',
      'Illustrations need API access. Your text draft can be saved.',
    )
  if (/今天.*备课/.test(msg))
    return t('今日 AI 课次已用完，明天可再创作。', 'No AI lessons left today. Try again tomorrow.')
  if (/今天.*绘本/.test(msg))
    return t('今日绘本名额已用完，明天可再创作。', 'No new books left today. Try again tomorrow.')
  if (/插画不足六页/.test(msg))
    return t(
      '新绘本至少需要 6 次插画请求，当前不足。已有绘本可按剩余次数单页绘制。',
      'A new book needs at least 6 image requests. Use remaining requests for individual pages of existing books.',
    )
  if (/本月插画请求/.test(msg))
    return t('本月插画请求已用完。', 'No illustration requests remain this month.')
  if (/本月共享文字/.test(msg))
    return t(
      '本月备课和绘本共用的文字请求已用完。',
      'This month’s text requests for lessons and books are used up.',
    )
  if (/本月绘本本数/.test(msg)) return t('本月的新绘本本数已用完。', 'No new book slots remain this month.')
  if (/插画名额/.test(msg))
    return t(
      '插画名额不足，请减少页数或稍后再试。',
      'Too few images left. Reduce the page count or try later.',
    )
  if (/本月/.test(msg))
    return t(
      '此项生成服务暂不可用，请查看对应的用量和授权状态。',
      'This generation service is unavailable. Check its limits and access.',
    )
  if (/未开放|停用|暂未开放/.test(msg))
    return t('当前未开放实时生成，可继续使用公开内容。', 'Live creation is off. Public content is available.')
  return t('服务繁忙或暂不可用，请稍后再试。', 'The service is busy or unavailable. Try again later.')
}
