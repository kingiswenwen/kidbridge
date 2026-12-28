import { Button, Link } from './Controls'
import { counted, quotaText } from './quotaText'
import React, { useState, useEffect } from 'react'
import { WarningCircle, BookOpenText, ChalkboardTeacher } from '@phosphor-icons/react'
import { reasonText, request } from './catalog'

export function PublicLimits({ t }) {
  const [limits, set] = useState()
  const [attempt, retry] = useState(0)
  useEffect(() => {
    let alive = true
    request('limits', undefined, 8000)
      .then((value) => {
        if (alive) set(value)
      })
      .catch(() => {
        if (alive) set(null)
      })
    return () => {
      alive = false
    }
  }, [attempt])
  if (!limits)
    return (
      <p>
        {limits === null
          ? t('名额暂时无法读取。', 'Limits unavailable.')
          : t('正在查看内测上限……', 'Loading limits…')}
        {limits === null && (
          <Button
            type="button"
            variant="link"
            onClick={() => {
              set(undefined)
              retry((n) => n + 1)
            }}
          >
            {t('重新读取名额', 'Retry limits')}
          </Button>
        )}
      </p>
    )
  if (limits.acceptance)
    return (
      <p className="publicLimits">
        {t('API 开放测试中，不限课次。', 'Open API testing · No lesson count limit.')}
      </p>
    )
  const { dailyLessons, dailyBooks, monthlyBooks, monthlyText, monthlyImages } = limits
  return (
    <p className="publicLimits">
      {t(
        `站长内测上限：每天 ${dailyLessons} 节课、${dailyBooks} 本书，每月 ${monthlyBooks} 本书。备课和故事每月共用 ${monthlyText} 次文字请求，插画每月 ${monthlyImages} 次。登录后查看实际余量。`,
        `Owner beta limits: ${counted(dailyLessons, 'lesson')} and ${counted(dailyBooks, 'book')} per day, up to ${counted(monthlyBooks, 'book')} per month. Monthly limits are ${counted(monthlyText, 'shared text request')} and ${counted(monthlyImages, 'illustration request')}. Sign in for current availability.`,
      )}
    </p>
  )
}
export function Quota({ ctx, kind = 'both', pages = 0, override, showPlanStatus = true }) {
  const { t, owner } = ctx
  const data = override || owner.session?.quota
  if (!owner.session || !ctx.live) return null
  if (!data)
    return (
      <p className="note" role="status">
        {t('正在核对可用名额……', 'Checking availability…')}
      </p>
    )
  const images =
    data.availableImages ?? (data.imageReason ? 0 : (data.requestRemaining ?? data.imageRemaining))
  const daily =
    data.dailyLessonRemaining ??
    Math.max(0, (data.accounting?.planLimit || 0) - (data.accounting?.plansToday || 0))
  const copy = quotaText(
    data.planRemaining,
    daily,
    data.textRemaining,
    data.availableBooks ?? data.daily,
    images,
  )
  const date =
    data.deadline &&
    new Date(Date.parse(data.deadline) + 28800000).toISOString().slice(0, 16).replace('T', ' ')
  const books = kind !== 'plan',
    plans = kind === 'both' || kind === 'plan'
  const explain =
    kind === 'images'
      ? data.imageReason
      : data.reason ||
        (!data.textOnly && pages > (data.requestRemaining ?? data.imageRemaining) ? '插画名额不足' : '')
  return (
    <div className="allowance" aria-live="polite">
      {kind !== 'both' && (
        <p>
          <strong>
            {kind === 'plan'
              ? t(
                  '本次成功备课占 1 节，文字请求 1–2 次，不用插画。',
                  'One lesson on success, 1–2 text requests, no illustrations.',
                )
              : kind === 'story'
                ? t(
                    '全书合计 1 本 + ' +
                      pages +
                      ' 张插画。现在只生成文字，成功占 1 本，文字请求 1–2 次。审核后另确认插画，每页 1 张。',
                    'Total for this book: 1 book + ' +
                      pages +
                      ' illustrations. Text first (1–2 requests). Approve illustrations separately, one per page.',
                  )
                : pages === 0
                  ? t(
                      '插画已齐。重绘每页请求 1 次，自动重试另计。',
                      'All pages illustrated. Each redraw uses one request plus any retry.',
                    )
                  : t(
                      '补齐需 ' + pages + ' 张，最多 ' + pages * 2 + ' 次请求。单页请求 1 次，重试另计。',
                      'Complete with ' +
                        pages +
                        (pages === 1 ? ' image, up to ' : ' images, up to ') +
                        pages * 2 +
                        ' requests. One request per page plus any retry.',
                    )}
          </strong>
        </p>
      )}
      {showPlanStatus && data.ownerPlan?.active && kind !== 'images' && (
        <p>
          {!data.textOnly
            ? t('文字正在使用你的 ChatGPT 套餐。', 'Using your ChatGPT plan for text.')
            : t(
                '文字正在使用你的 ChatGPT 套餐。API 恢复后可以续画。',
                'Using your ChatGPT plan for text. Resume illustrations when API access returns.',
              )}{' '}
          <Link href="https://chatgpt.com/settings/usage" target="_blank" rel="noreferrer">
            {t('管理用量', 'Manage usage')}
          </Link>
        </p>
      )}
      {showPlanStatus &&
        kind !== 'images' &&
        !data.ownerPlan?.active &&
        data.ownerPlan?.reason === 'plan_limit' &&
        !data.planReason && (
          <p>
            {t(
              '文字生成已切换到 API。插画使用独立的图片额度。',
              'Text generation has switched to the API. Illustrations have a separate limit.',
            )}
          </p>
        )}
      {data.acceptance && (
        <p>
          {t(
            'API 测试中，不限课次。已发请求会计入实际用量。',
            'API testing · No lesson count limit. Sent requests count towards actual usage.',
          )}
          {data.planReason && reasonText(data.planReason, t)}
          {books && explain && reasonText(explain, t)}
        </p>
      )}
      {!data.acceptance && plans && (
        <div>
          <strong>
            <ChalkboardTeacher />
            {t('AI 备课', 'AI lessons')}
          </strong>
          <span>{t('当前可做 ' + data.planRemaining + ' 节', copy.lessons)}</span>
          {data.planReason && <small>{reasonText(data.planReason, t)}</small>}
        </div>
      )}
      {!data.acceptance && books && (
        <div>
          {kind !== 'images' && (
            <>
              <strong>
                <BookOpenText />
                {t('绘本文字', 'Story drafts')}
              </strong>
              <span>{t('当前可新建 ' + (data.availableBooks ?? data.daily) + ' 本', copy.books)}</span>
            </>
          )}
          <strong>{t('本月 · 插画请求剩余 ' + images + ' 次', copy.images)}</strong>
          {explain && !(plans && explain === data.planReason) && (
            <small className={explain === '插画不足六页' ? 'bookLimit' : ''}>
              {explain !== '插画不足六页' && <WarningCircle />}
              {reasonText(explain, t)}
            </small>
          )}
        </div>
      )}
      {data.ledger && (
        <details className="usageHistory">
          <summary>{t('消耗流水 · 北京时间', 'Usage history · UTC+8')}</summary>
          <p>
            {t(
              '本次更新起最近 30 笔。失败或取消会释放作品名额，已发出的请求仍计入月上限。新任务编号与“我的内容”对应。',
              'Last 30 entries since this update. A failed or cancelled job releases the item. Sent requests still count toward the monthly limit.',
            )}
          </p>
          <Button variant="link" type="button" onClick={() => owner.refresh()}>
            {t('刷新余额', 'Refresh balance')}
          </Button>
          {data.ledger.map((row) => (
            <p key={row.eventId}>
              {new Date(row.at + 28800000).toISOString().slice(5, 19).replace('T', ' ')}
              {' · '}
              {
                {
                  plan: t('备课', 'Lesson'),
                  story: t('绘本文字', 'Book'),
                  image: t('插画', 'Image'),
                  redraw: t('重绘', 'Redraw'),
                }[row.kind]
              }
              {row.ref && ' #' + row.ref}
              {row.page ? t('第 ' + row.page + ' 页', ' p. ' + row.page) : ''}
              {' · '}
              {
                {
                  reserved: t('预占 1', '1 reserved'),
                  spent: t('成功 1', '1 completed'),
                  cancelled: t('取消，释放预占', 'Cancelled, slot released'),
                  returned: t('失败，释放预占', 'Failed, slot released'),
                  interrupted: t('中断待核对', 'Interrupted, check balance'),
                }[row.state]
              }
              {' · '}
              {t(
                (['story', 'plan'].includes(row.kind) ? '文字请求 ' : '插画请求 ') + row.requests + ' 次',
                row.requests + (row.requests === 1 ? ' request' : ' requests'),
              )}
              {row.failure &&
                ' · ' +
                  {
                    timeout: t('模型超时', 'Model timeout'),
                    connect: t('连接失败', 'Connection failed'),
                    network: t('网络中断', 'Network error'),
                    validation: t('内容校验失败', 'Validation failed'),
                    limit: t('服务限额', 'Service limit'),
                    upstream: t('上游异常', 'Upstream error'),
                    service: t('服务异常', 'Service error'),
                  }[row.failure]}
              {row.delivery === 'saved' && t(' · 已存本机', ' · Saved locally')}
              {row.delivery === 'done' && t(' · 等待本机保存', ' · Awaiting local save')}
              {row.delivery === 'expired' && row.state === 'spent' && t(' · 暂存已过期', ' · Result expired')}
              {row.state === 'returned' && row.ref && t(' · 无新草稿', ' · No new draft')}
              {Number.isFinite(row.durationMs) && ' · ' + Math.ceil(row.durationMs / 1000) + t(' 秒', ' s')}
            </p>
          ))}
        </details>
      )}
      {!data.acceptance && (
        <details>
          <summary>{t('查看名额和请求上限', 'Limits and request details')}</summary>
          {plans && (
            <p>
              {t(
                `今日 · 可用备课名额 ${daily} 节。本月 · 备课和绘本共用的文字请求剩 ${data.textRemaining} 次，重试计次。实际可用量取较小值。`,
                copy.requests,
              )}
            </p>
          )}
          {books && kind !== 'images' && (
            <p>
              {t(
                `今日 · 绘本名额剩 ${data.daily} 本。本月 · 绘本名额剩 ${data.monthly} 本。还需有共享文字及插画额度。`,
                `Book slots left today · ${data.daily}. This month · ${data.monthly}. Text and illustration limits also apply.`,
              )}
            </p>
          )}
          <p>
            {t(
              '每日上限按北京时间零点更新。已发出的插画请求含失败和重试。',
              'Daily limits reset at midnight in Beijing (UTC+8). Image requests include failed attempts and retries.',
            )}
          </p>
          {date && (
            <p>
              {t('本轮 API 授权截止于北京时间 ', 'Current API window ends at ') +
                date +
                t('。', ' Beijing time. ')}
              {data.ownerPlan?.active &&
                t(
                  '此日期影响插画和 API 请求，不代表个人订阅到期。',
                  'This affects illustrations and API requests. Your plan has its own dates.',
                )}
            </p>
          )}
        </details>
      )}
    </div>
  )
}
