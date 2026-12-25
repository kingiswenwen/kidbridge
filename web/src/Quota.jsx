import React from 'react'
import { Clock, WarningCircle, BookOpenText, ChalkboardTeacher } from '@phosphor-icons/react'
import { reasonText } from './catalog'

export function Quota({ ctx, kind = 'both', pages = 0, override }) {
  const { t, owner } = ctx
  const data = override || owner.session?.quota
  if (!owner.session || !ctx.live) return null
  if (!data)
    return (
      <p className="note" role="status">
        {t('正在核对可用名额…', 'Checking availability…')}
      </p>
    )
  const date =
    data.deadline &&
    new Date(Date.parse(data.deadline) + 28800000).toISOString().slice(0, 16).replace('T', ' ')
  const books = kind !== 'plan',
    plans = kind === 'both' || kind === 'plan'
  const explain =
    kind === 'images' ? data.imageReason : data.reason || (pages > data.imageRemaining ? '插画名额不足' : '')
  return (
    <div className="allowance" aria-live="polite">
      {plans && (
        <div>
          <strong>
            <ChalkboardTeacher />
            {t('AI 备课', 'AI lessons')}
          </strong>
          <span>
            {Number.isInteger(data.planRemaining)
              ? t('今天还可做 ' + data.planRemaining + ' 节', data.planRemaining + ' left today')
              : data.planReason
                ? t('暂不可用', 'Unavailable')
                : t('每日上限 10 节', 'Up to 10 daily')}
          </span>
          {data.planReason && (
            <small>
              <WarningCircle />
              {reasonText(data.planReason, t)}
            </small>
          )}
        </div>
      )}
      {books && (
        <div>
          <strong>
            <BookOpenText />
            {t('AI 绘本', 'AI books')}
          </strong>
          <span>
            {kind === 'images'
              ? t(
                  '本月还可请求 ' + data.imageRemaining + ' 张插画',
                  data.imageRemaining + ' image requests left this month',
                )
              : t(
                  '今天剩 ' + data.daily + ' 本 · 本月剩 ' + data.monthly + ' 本',
                  data.daily + ' left today · ' + data.monthly + ' this month',
                )}
          </span>
          {explain && (
            <small>
              <WarningCircle />
              {reasonText(explain, t)}
            </small>
          )}
        </div>
      )}
      {Number.isInteger(data.textRemaining) && kind !== 'images' && (
        <p>
          {t(
            '本站本月剩余请求 · 文字 ' + data.textRemaining + ' 次，插画 ' + data.imageRemaining + ' 次。',
            'Remaining on this site this month · ' +
              data.textRemaining +
              ' text and ' +
              data.imageRemaining +
              ' image requests.',
          )}
        </p>
      )}
      <p>
        <Clock />
        {kind === 'images'
          ? t('插画按实际请求次数计。', 'Each image request counts.')
          : t('每日名额按北京时间零点更新。', 'Daily limits reset at midnight in Beijing (UTC+8).')}
      </p>
      {date && <p>{t('本轮内测截止于北京时间 ', 'Pilot ends at ') + date + t('。', ' Beijing time.')}</p>}
    </div>
  )
}
