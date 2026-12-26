import React from 'react'
import { Clock, WarningCircle, BookOpenText, ChalkboardTeacher } from '@phosphor-icons/react'
import { reasonText } from './catalog'

export function Quota({ ctx, kind = 'both', pages = 0, override, showPlanStatus = true }) {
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
                    '本次成功生成占 1 本，文字请求 1–2 次。插画另确认，画完需 ' + pages + ' 张。',
                    'One book on success, 1–2 text requests. The ' +
                      pages +
                      ' illustrations need separate approval.',
                  )
                : t(
                    '补齐需 ' + pages + ' 张，最多 ' + pages * 2 + ' 次请求。单页占 1 张。',
                    'Complete with ' +
                      pages +
                      ' images, up to ' +
                      pages * 2 +
                      ' requests. A single page uses one image.',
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
          <a href="https://chatgpt.com/settings/usage" target="_blank" rel="noreferrer">
            {t('管理用量', 'Manage usage')}
          </a>
        </p>
      )}
      {showPlanStatus && data.ownerPlan?.reason === 'plan_limit' && (
        <p>
          {data.ownerPlan.mode === 'plan_first' &&
          data.ownerPlan.connected &&
          !(kind === 'plan' ? data.planReason : data.reason) &&
          kind !== 'images'
            ? t(
                '订阅已达用量上限，文字暂用 API。用量恢复后，请在项目模型中重测订阅。',
                'Plan limit reached. Text now uses the API. After your allowance resets, retest your plan in Project Models.',
              )
            : t('个人套餐已达上限。', 'Your plan has reached a limit.')}{' '}
          <a href="https://chatgpt.com/settings/usage" target="_blank" rel="noreferrer">
            {t('管理用量', 'Manage usage')}
          </a>
        </p>
      )}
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
                  '本月插画余额 ' + data.imageRemaining + ' 张',
                  data.imageRemaining + ' image credits left this month',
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
      <details>
        <summary>{t('查看名额和请求上限', 'Limits and request details')}</summary>
        {Number.isInteger(data.requestRemaining) && (
          <p>
            {t(
              'API 插画请求剩余 ' + data.requestRemaining + ' 次，达到上限后即使有余额也需等待。',
              data.requestRemaining + ' API image requests left. The cap applies even with unused credits.',
            )}
          </p>
        )}
        {Number.isInteger(data.textRemaining) && kind !== 'images' && (
          <p>
            {t(
              '本站本月剩余请求 · 文字 ' + data.textRemaining + ' 次，插画 ' + data.imageRemaining + ' 张。',
              'Remaining on this site this month · ' +
                data.textRemaining +
                ' text and ' +
                data.imageRemaining +
                ' image credits.',
            )}
          </p>
        )}
        <p>
          <Clock />
          {kind === 'images'
            ? t('只按成功保存的插画扣站内名额。', 'Only saved images use site credits.')
            : t('每日名额按北京时间零点更新。', 'Daily limits reset at midnight in Beijing (UTC+8).')}
        </p>
        {date && (
          <p>
            {t('本轮 API 授权截止于北京时间 ', 'Current API window ends at ') +
              date +
              t('。', ' Beijing time.')}
            {data.ownerPlan?.active &&
              t(
                '此日期影响插画和 API 请求，不代表个人订阅到期。',
                'This affects illustrations and API requests. Your plan has its own dates.',
              )}
          </p>
        )}
      </details>
    </div>
  )
}
