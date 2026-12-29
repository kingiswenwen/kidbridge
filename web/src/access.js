// A failed session read is not a sign-out. Keep private routes in place
// until the owner can authenticate again, without exposing saved titles.
export function resumeAfterLogin(hash) {
  return /^#\/?(?:library|plan|outline|lesson-review|parent-check|parent-preview|preview|trial|play|read|studio|stories|account|data|create)(?:[/\?]|$)/.test(
    hash,
  )
}
export function homeChoice({ live, blocked, tailored }) {
  if (live && !blocked) return 'ai'
  return tailored ? 'sample' : 'template'
}

export function familyAvailability({ state, acceptance }, t) {
  switch (state) {
    case 'ready':
      return acceptance
        ? t('AI 备课可用 · 无需登录，可反复生成。', 'AI ready · Create lessons without signing in.')
        : t(
            'AI 备课可用 · 免登录，每 28 天可生成 1 节课。',
            'AI ready · One lesson every 28 days. No sign-in needed.',
          )
    case 'checking':
      return t(
        '正在确认能否生成，确认后按钮会自动亮起。',
        'Checking lesson availability. The button will turn on when ready.',
      )
    case 'used':
      return t(
        '本期 AI 课已生成。可在“我的内容”反复上课。',
        'Lesson created. Replay your lesson in My content.',
      )
    case 'limited':
      return acceptance
        ? t(
            '提交较密集，请在最后一次提交 1 分钟后重新检查。',
            'Check again one minute after the last request.',
          )
        : t(
            '当前浏览器或网络暂时无法继续生成，请稍后再试。',
            'Browser or network limit reached. Try again later.',
          )
    case 'running':
      return t('上一课还在生成，请在原标签页查看。', 'A lesson is still being created. Check the original tab.')
    case 'busy':
      return t('AI 备课繁忙，请稍后再试。', 'AI lessons are busy. Try later.')
    case 'offline':
      return t('暂时连不上 AI，请检查网络后重试。', 'Could not connect. Check your network and try again.')
    case 'full':
      return t('本站暂时没有可用的 AI 备课名额，请稍后再试。', 'No AI lesson slots are available. Try later.')
    default:
      return t('AI 备课暂未开放，可先用本机练习。', 'AI lessons are unavailable. Try a local activity.')
  }
}
