import { Button, CheckField, Dropdown, Link, TextField, Toggle } from './Controls'
import { BookImage } from './BookImage'
import React, { useState, useRef, useEffect } from 'react'
import {
  ArrowRight,
  PaintBrush,
  Sparkle,
  CheckCircle,
  Clock,
  Pause,
  ArrowClockwise,
  BookOpen,
  ImageSquare,
} from '@phosphor-icons/react'
import { title, request, problemText, reasonText } from './catalog'
import { shelf, finished, isComplete, approvedBook, writeBook, mergeImages } from './library'
import { AgeNotice, Back, CreationLinks, Picture, ErrorNote, Dialog } from './Commons'
import { remember, draft, trackImages, finishImages } from './Generation'
import { Quota } from './Quota'
import { olderBand } from './guide'
import { imageSource } from './library'

const species = [
  ['rabbit', '小兔', 'Bunny'],
  ['cat', '小猫', 'Kitten'],
  ['hedgehog', '小刺猬', 'Hedgehog'],
  ['elephant', '小象', 'Elephant'],
  ['panda', '小熊猫', 'Red panda'],
  ['bear', '小熊', 'Bear cub'],
]
const wardrobe = [
  ['yellow', '黄围巾', 'Yellow scarf'],
  ['red', '红围巾', 'Red scarf'],
  ['blue', '蓝围巾', 'Blue scarf'],
  ['green', '绿围巾', 'Green scarf'],
]
const pronouns = [
  ['neutral', '用昵称', 'Neutral'],
  ['she', '她 · she', 'She / her'],
  ['he', '他 · he', 'He / him'],
]
const styles = [
  ['watercolor', '水彩', 'Watercolor'],
  ['cartoon', '卡通', 'Cartoon'],
  ['ink', '国风', 'Ink wash'],
]
const inUse = (v, list) => list.find((entry) => entry[0] === v)
function Select({ t, label, value, options, update }) {
  return (
    <label>
      {label}
      <Dropdown
        aria-label={label}
        value={value}
        onChange={update}
        options={options.map(([v, z, a]) => [v, t(z, a)])}
      />
    </label>
  )
}
function Adult({ t, checked, onChange, art = false }) {
  return (
    <label className="consentLine">
      <CheckField type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        {art
          ? t(
              '我已逐页审核，同意把故事、逐页画面要求、角色设定和参考插画发给 OpenAI。开始绘制后文字将锁定。',
              'I reviewed each page. Send the story, page directions, character and reference art to OpenAI. Text locks once illustration begins.',
            )
          : t(
              '我是成人，确认只提交虚构素材给 OpenAI，不含孩子的真实姓名或其他个人信息。',
              'I am an adult. Send fictional material only to OpenAI. No real names or personal details.',
            )}
      </span>
    </label>
  )
}
function Retention({ t }) {
  return (
    <p className="note">
      {t(
        '输入草稿暂存本标签页。生成结果在服务端暂存最多约一小时，本机保存后即清除服务端暂存。本站服务器保留约 90 天角色设定，私人插画需另行删除。',
        'This tab keeps your input. Results are buffered on the server until saved locally or for about an hour. This site keeps character details for about 90 days. Private illustrations can be deleted separately.',
      )}{' '}
      <Link href="#privacy" target="_blank" rel="noreferrer">
        {t('隐私说明', 'Privacy details')}
      </Link>
    </p>
  )
}
export function NewStory({ ctx }) {
  const { t, en, owner, go } = ctx
  const [form, set] = useState(() => ({
    name: '',
    idea: '',
    pages: 8,
    style: 'watercolor',
    animal: 'rabbit',
    color: 'yellow',
    pronoun: 'neutral',
    science: false,
    ...(ctx.storySeed || draft('story')),
    ...(!ctx.generation.busy('story') && { age: ctx.age }),
  }))
  const busy = ctx.generation.busy('story')
  useEffect(() => {
    if (!busy) set((old) => (old.age === ctx.age ? old : { ...old, age: ctx.age }))
  }, [busy, ctx.age])
  const [adult, agree] = useState(() => ctx.generation.busy('story'))
  const [problem, warn] = useState('')
  useEffect(() => {
    if (!remember('story', form)) warn(t('无法暂存输入，请检查存储权限。', 'Draft storage unavailable.'))
  }, [form])
  const quota = owner.session.quota
  const ideaSize = [...form.idea.trim().normalize('NFKC')].length
  const missing = !form.age
    ? t('AI 创作前请选择阅读年龄。', 'Choose a reading age before creating a story.')
    : ideaSize > 120
      ? t('请缩短故事想法。', 'Shorten the story idea.')
      : !form.name.trim()
        ? t('请填虚构昵称。', 'Add a made-up name.')
        : !form.idea.trim()
          ? t('写下一个故事想法。', 'Describe a story idea.')
          : !adult
            ? t('请勾选上方的成人确认框。', 'Check the adult confirmation box above.')
            : null
  const blocked =
    ctx.noStories ||
    !quota ||
    (!quota.textOnly && (quota.requestRemaining ?? quota.imageRemaining) < form.pages) ||
    owner.unreachable
  const change = (key, v) => {
    if (!['age', 'pages'].includes(key)) agree(false)
    warn('')
    set((old) => ({ ...old, [key]: v }))
  }
  function create(e) {
    e.preventDefault()
    if (busy || missing || blocked) return
    try {
      warn('')
      ctx.generation.start(
        'story',
        {
          ...form,
          name: form.name.trim(),
          idea: form.idea.trim(),
          bilingual: true,
          ageGroup: olderBand(form.age) ? '5-6' : '3-4',
        },
        form,
      )
      ctx.clearStorySeed()
    } catch (e) {
      warn(problemText(e, t))
    }
  }
  return (
    <main className="sheet studio">
      <CreationLinks ctx={ctx} at="stories" />
      <Back ctx={ctx} to="stories" label={t('绘本馆', 'Stories')} />
      <h1>{t('创作一本双语绘本', 'Create a bilingual story')}</h1>
      <p className="subtitle">
        {t(
          '先写故事，家长审核后再画插图。成书后可以中英点读、连续听、导出或打印。',
          'Edit the story first. Approve it before illustration. Read aloud in two languages, save or print.',
        )}
      </p>
      {blocked && !busy && (
        <div role="status" className="templateMode">
          <strong>{t('暂不能新建绘本', 'New books are unavailable')}</strong>
          <p>
            {quota?.reason
              ? reasonText(quota.reason, t)
              : owner.unreachable || !quota
                ? t('请检查连接后再试。', 'Check your connection and try again.')
                : t(
                    '剩余插画请求不足，请减少页数。',
                    'There are too few illustration requests for these pages.',
                  )}
          </p>
          <Button variant="link" onClick={() => go('stories', 'mine')}>
            {t('打开已有绘本', 'Open my books')}
            <ArrowRight />
          </Button>
        </div>
      )}
      <div className="workflow">
        <span className="current">1　{t('故事想法', 'Story idea')}</span>
        <ArrowRight />
        <span>2　{t('审文字', 'Review')}</span>
        <ArrowRight />
        <span>3　{t('画插图', 'Illustrate')}</span>
      </div>
      <form onSubmit={create}>
        <fieldset disabled={busy}>
          <label>
            {t('虚构主角昵称', 'Made-up name')}
            <TextField
              maxLength={12}
              required
              value={form.name}
              placeholder={t('例如，栗栗', 'For example, Pip')}
              onChange={(e) => change('name', e.target.value)}
            />
          </label>
          <div className="settingRow">
            <Select
              t={t}
              label={t('主角', 'Character')}
              value={form.animal}
              update={(v) => change('animal', v)}
              options={species}
            />
            <Select
              t={t}
              label={t('外形标志', 'Signature detail')}
              value={form.color}
              update={(v) => change('color', v)}
              options={wardrobe}
            />
            <Select
              t={t}
              label={t('英文称呼', 'Pronouns')}
              value={form.pronoun}
              update={(v) => change('pronoun', v)}
              options={pronouns}
            />
          </div>
          <label>
            {t('故事想法', 'Story idea')}
            <TextField
              multiline
              value={form.idea}
              aria-invalid={ideaSize > 120}
              rows={3}
              required
              onChange={(e) => change('idea', e.target.value)}
              placeholder={t(
                '例如，栗栗每天画下窗外的月亮。为什么有时像香蕉，有时像圆饼？',
                'Pip draws the Moon each night. Why does it look like a banana some nights and a round cookie on others?',
              )}
            />
          </label>
          <div className="spread">
            <label className="consentLine">
              <CheckField
                type="checkbox"
                checked={form.science}
                onChange={(e) => change('science', e.target.checked)}
              />
              {t('用简单的话讲清科学原理', 'Include a simple scientific explanation')}
            </label>
            <span className="note">{ideaSize} / 120</span>
          </div>
          <AgeNotice ctx={ctx} />
          <div className="settingRow">
            <Select
              t={t}
              label={t('阅读年龄', 'Reading age')}
              value={form.age}
              update={(v) => {
                ctx.setAge(+v)
                change('age', +v)
              }}
              options={[[0, '全部年龄', 'All ages'], ...[3, 4, 5, 6].map((n) => [n, n + ' 岁', 'Age ' + n])]}
            />
            <Select
              t={t}
              label={t('页数', 'Length')}
              value={form.pages}
              update={(v) => change('pages', +v)}
              options={[6, 8, 10].map((n) => [n, n + ' 页', n + ' pages'])}
            />
            <Select
              t={t}
              label={t('画风', 'Art style')}
              value={form.style}
              update={(v) => change('style', v)}
              options={styles}
            />
          </div>
          <div className="settingPreview">
            <BookOpen />
            {form.name.trim() || t('主角', 'Character')} · {t(...inUse(form.animal, species).slice(1))} ·{' '}
            {t(...inUse(form.color, wardrobe).slice(1))} · {t(...inUse(form.style, styles).slice(1))}
          </div>
          <p className="note">
            {t(
              'AI 会补全外观细节。每页参考同一份角色设定，仍可能有差异。',
              'AI fills in the details. Appearance may vary slightly across pages.',
            )}
          </p>
          {!blocked && <Adult t={t} checked={adult} onChange={agree} />}
          <Retention t={t} />
        </fieldset>
        <Quota ctx={ctx} kind="story" pages={form.pages} />
        <p className="notice">
          <Clock />
          {t(
            '文字通常需几十秒，成功后占 1 本。插图另计，通常需几分钟。',
            'Allow tens of seconds for text. A saved story uses one book. Illustrations are separate and can take several minutes.',
          )}
        </p>
        {owner.unreachable && (
          <Button type="button" variant="link" onClick={owner.refresh}>
            {t('连接中断，重试', 'Reconnect')}
          </Button>
        )}
        <ErrorNote>{problem}</ErrorNote>
        <Button
          type="submit"
          loading={busy}
          variant="primary"
          className="wide"
          disabled={!!missing || busy || blocked}
        >
          <Sparkle />
          {busy
            ? t('正在写故事，请稍候……', 'Writing your story…')
            : t('生成双语文字草稿', 'Create a bilingual draft')}
        </Button>
        <p className="note" role="status">
          {busy
            ? t(
                '本标签页刷新会自动续查，结果存入我的内容。',
                'Refresh this tab to resume. Results go to My content.',
              )
            : !blocked
              ? missing
              : null}
        </p>
      </form>
    </main>
  )
}

function PageReview({ book, i, t, flag, approve, approved, disabled }) {
  const lead = book.settings?.animal
    ? t(...(inUse(book.settings.animal, species) || species[0]).slice(1))
    : ''
  const main = [lead, book.name].filter(Boolean).join(' ')
  const p = book.pages[i]
  const issues = [
    [
      t('角色缺席', 'Missing character'),
      t(
        '补全本页已登场的角色，主角' + main + '和在场伙伴都要清晰可见。',
        'Show ' + main + ' and all companions present on this page clearly.',
      ),
    ],
    [
      t('提前登场', 'Appeared early'),
      t(
        '移除尚未登场的角色，不画预告或背景剪影。',
        'Remove characters who have not appeared yet, including silhouettes.',
      ),
    ],
    [
      t('数目不符', 'Wrong count'),
      t(
        '核对所有位置的总数。一双鞋共两只，不重复画合计。',
        'Match the total across all locations. A pair has two shoes. Do not draw extras.',
      ),
    ],
    [
      t('物品或印迹不符', 'Objects or tracks'),
      t(
        '补全实物。动物爪印每枚为一块大肉垫和四颗分开的小圆趾，禁止鞋底防滑纹。',
        'Include every item. Each paw print has a soft central pad and four round toes. Remove all shoe tread.',
      ),
    ],
  ]
  const [selected, select] = useState([])
  const detail = Array.from(
    new Set(
      p.zh.match(
        /(?:[一二两三四五六七八九十0-9]+[双只枚个串对])?[红黄蓝绿白黑色]*(?:苹果|香蕉|草莓|篮子|雨靴|鞋印|靴印|脚印|足迹|爪印|靴子|鞋子|刺猬|雨伞|小兔|小猫|狐狸|松鼠)/g,
      ) || [],
    ),
  )
  return (
    <details className="artReview">
      <summary>
        {approved ? t('本版已核对', 'Version checked') : t('核对图文 · 待检查', 'Review this illustration')}
      </summary>
      <p>
        {t(
          '检查角色、数量和印迹。动物小爪印应有肉垫和圆趾。旧图保留原样，只有确认重绘并成功后才替换。',
          'Check characters, counts and tracks. Look for paw pads and round toes. Existing art stays until a confirmed redraw succeeds.',
        )}
      </p>
      <p>
        {t('主角', 'Lead')} · {main}
      </p>
      {detail.length > 0 && (
        <p>
          {t('对照原文', 'Chinese text cues')} · {detail.join(' · ')}
        </p>
      )}
      <Link href={imageSource(p)} target="_blank" rel="noreferrer">
        {t('放大看图', 'Inspect full image')}
      </Link>
      <div className="actions">
        {issues.map(([label], j) => (
          <Toggle
            type="button"
            variant="secondary"
            pressed={selected.includes(j)}
            key={j}
            onClick={() => select((prev) => (prev.includes(j) ? prev.filter((x) => x !== j) : [...prev, j]))}
          >
            {label}
          </Toggle>
        ))}
      </div>
      {selected.length ? (
        <Button
          variant="secondary"
          disabled={disabled}
          onClick={() =>
            flag(
              selected.length === 1
                ? issues[selected[0]][1]
                : t('按本页原文修正：', 'Match this page. Fix ') +
                    selected.map((j) => issues[j][0]).join(' · '),
            )
          }
        >
          {t('带着问题去重绘', 'Review redraw instructions')}
        </Button>
      ) : (
        <Button variant="link" disabled={disabled} onClick={() => approve(!approved)}>
          {approved ? t('重新核对', 'Check again') : t('确认图文相符', 'Confirm illustration matches')}
        </Button>
      )}
    </details>
  )
}

export function StoryEditor({ ctx, saved }) {
  const { go, en, t, owner } = ctx
  const live = ctx.live && !saved.erased
  const [state, display] = useState({ running: false, checking: live, pausing: false })
  const [busy, work] = useState(false)
  // An approval applies only to this exact copy, including edits made in another tab.
  const [reviewed, setReviewed] = useState(() => draft('job-images')?.reviewKey ?? null)
  const reviewKey = JSON.stringify([saved.id, saved.style, saved.pages.map((p) => [p.zh, p.en, p.artNote])])
  const agreed = reviewed === reviewKey
  const agree = (ok) => setReviewed(ok ? reviewKey : null)
  const [warning, warn] = useState('')
  const [blocked, block] = useState(false)
  const [correction, correct] = useState('')
  const [redraw, ask] = useState(null)
  const [pauseRequested, setPauseRequested] = useState(false)
  const reviewZone = useRef(null)
  const mounted = useRef(false)
  const flight = useRef(0)
  const timer = useRef()
  const locked = !!saved.started || finished(saved) > 0
  const all = isComplete(saved)
  const approved = approvedBook(saved)
  const account = owner.session
  const stop = busy || state.checking || state.running
  const canPaint = live && !stop && !blocked && !owner.unreachable && !account.quota?.imageReason && agreed
  const copy = { ...saved, pages: saved.pages.map((p) => ({ zh: p.zh, en: p.en })) }
  const completeText = saved.pages.every(
    (p) => (p.artNote || '').length <= 120 && p.zh.trim() && (!saved.bilingual || p.en?.trim()),
  )
  const fallback = t('本机没有这份草稿。请检查其他标签页。', 'This draft was removed in another tab.')
  const index = saved.id
  function fail(e) {
    if (mounted.current) {
      warn(problemText(e, t))
      block(true)
      display({ running: false, checking: false })
    }
  }
  useEffect(() => {
    mounted.current = true
    if (live) sync()
    return () => {
      mounted.current = false
      clearTimeout(timer.current)
      flight.current++
    }
  }, [index, live])
  // Poll a running job only. A broken connection never causes another paid POST.
  async function sync(data) {
    clearTimeout(timer.current)
    const revision = ++flight.current
    try {
      const info = data || (await request('images?storyId=' + encodeURIComponent(index), undefined, 18000))
      if (!mounted.current || revision !== flight.current || !ctx.stillSigned()) return
      const current = shelf().find((b) => b.id === index)
      if (!current) {
        warn(fallback)
        return
      }
      owner.applyQuota(info.quota)
      const next = mergeImages(current, info)
      if (JSON.stringify(next) !== JSON.stringify(current)) writeBook(next)
      finishImages(index, info)
      display({ ...info, checking: false })
      block(false)
      if (info.running) {
        timer.current = setTimeout(() => sync(), 1600)
      } else {
        if (info.message)
          warn(
            t(
              info.message,
              /取消/.test(info.message)
                ? 'Cancelled. Completed pages are saved.'
                : /超时|网络/.test(info.message)
                  ? 'Network error or timeout. Resume missing pages.'
                  : /保存失败/.test(info.message)
                    ? 'The image could not be saved. Try again later.'
                    : /额度|名额|上限/.test(info.message)
                      ? 'Request limit reached. Check the available quota.'
                      : 'Illustration failed. Review the page and try again.',
            ),
          )
        else warn('')
        if (data || info.started) owner.refresh()
      }
    } catch (e) {
      if (revision === flight.current) fail(e)
    }
  }
  function approve(i, ok) {
    const current = shelf().find((b) => b.id === index)
    if (!current || imageSource(current.pages[i]) !== imageSource(saved.pages[i])) return warn(fallback)
    try {
      writeBook({
        ...current,
        pages: current.pages.map((p, j) =>
          j === i ? { ...p, checkedVersion: ok ? imageSource(p) : null } : p,
        ),
      })
    } catch (e) {
      warn(problemText(e, t))
    }
  }
  function edit(i, lang, v) {
    if (locked || stop || blocked) return
    const current = shelf().find((b) => b.id === index)
    if (!current || current.started || JSON.stringify(current.pages) !== JSON.stringify(saved.pages)) {
      agree(false)
      warn(current ? t('草稿已更新，请重新核对。', 'Review the updated draft first.') : fallback)
      return
    }
    try {
      agree(false)
      writeBook({ ...current, pages: current.pages.map((p, n) => (n === i ? { ...p, [lang]: v } : p)) })
      warn('')
    } catch (e) {
      warn(problemText(e, t))
    }
  }
  async function paint(page, replace = false) {
    if (!canPaint || !completeText) return
    work(true)
    ask(null)
    warn('')
    setPauseRequested(false)
    const current = shelf().find((b) => b.id === index)
    if (
      !current ||
      current.style !== saved.style ||
      JSON.stringify(current.pages) !== JSON.stringify(saved.pages)
    ) {
      agree(false)
      work(false)
      warn(t('草稿已更新，请重新核对。', 'Review the updated draft first.'))
      return
    }
    try {
      trackImages(index, reviewKey)
      const info = await request(
        'images',
        {
          storyId: index,
          style: saved.style,
          scenes: copy.pages,
          notes: current.pages.map((p) => p.artNote?.trim() || ''),
          page,
          ...(replace
            ? { redraw: true, correction: correction.trim(), expectedVersion: current.pages[page].version }
            : {}),
        },
        20000,
      )
      if (!mounted.current) return
      await sync(info)
      if (ctx.stillSigned()) owner.refresh()
    } catch (e) {
      if (e.status && e.status < 500 && e.status !== 409) {
        finishImages(index, { urls: [''], message: 'failed' })
        warn(problemText(e, t))
        owner.refresh()
      } else fail(e)
    } finally {
      if (mounted.current) work(false)
    }
  }
  async function pause(cancel = false) {
    if (!state.running || busy || state.pausing) return
    work(true)
    try {
      const info = await request('pause', { storyId: index, cancel }, 18000)
      if (!mounted.current) return
      await sync(info)
      setPauseRequested(true)
    } catch (e) {
      fail(e)
    } finally {
      if (mounted.current) work(false)
    }
  }
  const name = title(saved, en)
  const max = saved.ageGroup === '3-4' ? 40 : 70
  return (
    <main className="sheet studio">
      <Back ctx={ctx} to="stories/mine" label={t('我的创作', 'My books')} />
      <div className="sectionBar">
        <h1>{name}</h1>
        {all && (
          <Button variant="primary" disabled={!approved} onClick={() => go('stories', index)}>
            <BookOpen />
            {t('阅读绘本', 'Read story')}
          </Button>
        )}
      </div>
      <p className="subtitle">
        {all ? (
          t(
            approved
              ? 'AI 生成 · 图文已逐页核对，仅自己可见。'
              : '插图已齐，仍需逐页核对图文并确认后才能阅读。',
            approved
              ? 'AI-generated · All pages reviewed. Private to you.'
              : 'Illustrations complete. Check and confirm every page before reading.',
          )
        ) : (
          <>
            {' '}
            {t('AI 生成 · 本机草稿', 'AI-generated · Local draft')} ·{' '}
            {locked
              ? t('文字已锁定，插画可分次绘制', 'Text locked. Illustrations can be resumed.')
              : t(
                  '可逐页改写，文字自动保存在本机。',
                  'Edit each page. Text saves automatically in this browser.',
                )}
          </>
        )}
      </p>
      <div className="workflow">
        <span>
          <CheckCircle />
          {t('故事想法', 'Story idea')}
        </span>
        <ArrowRight />
        <span className={locked ? '' : 'current'}>{t('审文字', 'Review')}</span>
        <ArrowRight />
        <span className={locked ? 'current' : ''}>{t('画插图', 'Illustrate')}</span>
      </div>
      {saved.erased && (
        <p className="notice">
          {t(
            '本站服务器插画已删除，保留本机文字。',
            'Server illustrations were deleted. You can still read the text here.',
          )}
        </p>
      )}
      {live && <Quota ctx={ctx} kind="images" pages={saved.pages.length - finished(saved)} />}
      {live && (
        <p className="note">
          {t(
            '预计每页 1–3 分钟，失败最多重试一次。取消或失败会释放预占，已发出的插画请求仍计入本月上限。',
            'Allow about 1–3 min per page, with up to one retry. A failed or cancelled page releases its slot. Sent requests still count toward the monthly limit.',
          )}
        </p>
      )}
      <div className="bookProgress" role="status">
        <div className="spread">
          <b>
            {t('已完成插图', 'Illustrations')}　{finished(saved)} / {saved.pages.length}
          </b>
          {state.running && account.features?.cancel && (
            <Button variant="secondary" disabled={busy || state.pausing} onClick={() => pause(true)}>
              {t('取消绘制', 'Cancel drawing')}
            </Button>
          )}
          {state.running && account.features?.pause && (
            <Button variant="secondary" disabled={busy || state.pausing} onClick={() => pause()}>
              <Pause />
              {state.pausing ? t('正在暂停', 'Pausing') : t('画完这页暂停', 'Pause after page')}
            </Button>
          )}
        </div>
        {finished(saved) > 0 && (
          <p>
            {t('图文核对', 'Illustrations checked')} ·{' '}
            {saved.pages.filter((p) => p.imageUrl && p.checkedVersion === imageSource(p)).length} /{' '}
            {saved.pages.length}
          </p>
        )}
        <progress value={finished(saved)} max={saved.pages.length} />
        {state.running && (
          <p>
            {Number.isInteger(state.currentPage)
              ? t(
                  '正在画第 ' + (state.currentPage + 1) + ' 页。',
                  'Drawing page ' + (state.currentPage + 1) + '. ',
                )
              : null}
            {state.pausing || pauseRequested
              ? t('画完这页就暂停。', 'Pausing after this page.')
              : t(
                  '可以离开，服务器会继续。回到“我的创作”查看最新进度。',
                  'You can leave. The server keeps working. Reopen My books to check progress.',
                )}
          </p>
        )}
        {state.checking && <p>{t('正在核对服务器进度……', 'Checking server progress…')}</p>}
        {pauseRequested && !state.running && !all && !warning && (
          <p>
            {t(
              '已暂停。已完成的插画会保留，可以继续画空白页。',
              'Paused. Finished pictures are saved. You can resume the missing pages.',
            )}
          </p>
        )}
      </div>
      {saved.erased ? null : live ? (
        <>
          <div ref={reviewZone}>
            <Adult t={t} art checked={agreed} onChange={agree} />
          </div>
          <Retention t={t} />
          <p className="note">
            {t(
              '请核对每一页的角色、动作和物品数量，再确认绘制。',
              'Check each page’s characters, actions and number of objects before drawing.',
            )}
          </p>
        </>
      ) : (
        <p className="notice">
          {t(
            '实时绘制当前关闭，已保存的文字和图片仍可查看。',
            'Illustration is off. Saved text and images remain available.',
          )}
        </p>
      )}
      <ErrorNote>{warning}</ErrorNote>
      {live && (blocked || owner.unreachable) && (
        <Button
          variant="secondary"
          onClick={() => {
            owner.refresh()
            sync()
          }}
        >
          <ArrowClockwise />
          {t('重新检查进度', 'Check progress')}
        </Button>
      )}
      {live && !state.running && !all && (
        <Button
          variant="primary"
          className="wide"
          disabled={!canPaint || !completeText}
          onClick={() => paint()}
        >
          <PaintBrush />
          {locked
            ? t('继续画空白页', 'Illustrate missing pages')
            : t('确认文字，开始绘制', 'Approve and illustrate')}
        </Button>
      )}
      {live && !completeText && (
        <p className="notice">
          {t(
            '请补全每页文字并将画面要求控制在 120 字内。',
            'Complete the text and keep each page direction within 120 characters.',
          )}
        </p>
      )}
      {saved.pages.map((p, i) => {
        const drawing = state.running && state.currentPage === i
        return (
          <article className="pageEdit" key={i}>
            <div className="pageThumb">
              {p.imageUrl ? (
                <BookImage
                  key={imageSource(p)}
                  priority={i < 2}
                  src={imageSource(p)}
                  alt={name + ' · ' + (i + 1)}
                />
              ) : (
                <span className={'placeholder' + (drawing ? ' skeleton' : '')}>
                  <ImageSquare weight="duotone" />
                  {drawing ? t('绘制中', 'Drawing') : t('等待插画', 'Not drawn')}
                </span>
              )}
              <strong>{t('第 ' + (i + 1) + ' 页', 'Page ' + (i + 1))}</strong>
            </div>
            <div className="editText">
              {locked ? (
                <>
                  <p lang="zh-CN">{p.zh}</p>
                  <p lang="en">{p.en}</p>
                </>
              ) : (
                <>
                  <label>
                    {t('中文', 'Chinese')} · {p.zh.length}/{max}
                    <TextField
                      multiline
                      value={p.zh}
                      disabled={stop || blocked}
                      rows={2}
                      maxLength={max}
                      onChange={(e) => edit(i, 'zh', e.target.value)}
                    />
                  </label>
                  {saved.bilingual && (
                    <label>
                      English
                      <TextField
                        multiline
                        value={p.en || ''}
                        disabled={stop || blocked}
                        maxLength={300}
                        rows={2}
                        onChange={(e) => edit(i, 'en', e.target.value)}
                      />
                    </label>
                  )}
                </>
              )}
              {!locked && (
                <label>
                  {t('本页画面要求（可选）', 'Page directions (optional)')} · {(p.artNote || '').length}/120
                  <TextField
                    multiline
                    disabled={stop || blocked}
                    value={p.artNote || ''}
                    rows={2}
                    placeholder={t(
                      '例如：小刺猬本页还没出现。地面留下两枚小爪印，苹果在篮子里。',
                      'Example: No hedgehog yet. Two paw prints on the ground. An apple in the basket.',
                    )}
                    onChange={(e) => edit(i, 'artNote', e.target.value)}
                    aria-invalid={(p.artNote || '').length > 120}
                  />
                </label>
              )}
              {locked && p.artNote && (
                <p>
                  {t('本页画面要求', 'Page directions')} · {p.artNote}
                </p>
              )}
              {p.imageUrl && (
                <PageReview
                  key={imageSource(p)}
                  book={saved}
                  i={i}
                  t={t}
                  disabled={stop || !live}
                  approved={p.checkedVersion === imageSource(p)}
                  approve={(ok) => approve(i, ok)}
                  flag={(v) => {
                    correct(v)
                    ask(i)
                  }}
                />
              )}
              {live && (!p.imageUrl || account.features?.redraw) && (
                <Button
                  variant="link"
                  disabled={!canPaint || !completeText}
                  onClick={() => {
                    if (!p.imageUrl) return paint(i)
                    correct('')
                    ask(i)
                  }}
                >
                  <PaintBrush />
                  {p.imageUrl ? t('重绘这一页', 'Redraw page') : t('只画这一页', 'Draw this page')}
                </Button>
              )}
            </div>
          </article>
        )
      })}
      {live && !agreed && !stop && completeText && !all && (
        <Button
          variant="link"
          onClick={() => {
            reviewZone.current?.scrollIntoView({ block: 'center' })
            reviewZone.current?.querySelector('input')?.focus({ preventScroll: true })
          }}
        >
          {t('绘制前请核对最新文字，回到审核处', 'Review your latest text before illustrating')}
          <ArrowRight />
        </Button>
      )}
      <div className="actions tailTools">
        {all ? (
          <Button variant="primary" disabled={!approved} onClick={() => go('stories', index)}>
            <BookOpen />
            {t('阅读绘本', 'Read story')}
          </Button>
        ) : (
          live && (
            <Button variant="primary" disabled={!canPaint || !completeText} onClick={() => paint()}>
              <PaintBrush />
              {t('绘制所有空白页', 'Draw all missing pages')}
            </Button>
          )
        )}
        {live && (
          <Button variant="link" disabled={stop} onClick={() => ctx.remake(saved)}>
            {t('换个想法，另做一本', 'Create a new version')}
            <ArrowRight />
          </Button>
        )}
      </div>
      <ErrorNote>{warning}</ErrorNote>
      {redraw !== null && (
        <Dialog
          t={t}
          title={t('重绘第 ' + (redraw + 1) + ' 页？', 'Redraw page ' + (redraw + 1) + '?')}
          close={() => ask(null)}
        >
          <p>{saved.pages[redraw][en ? 'en' : 'zh'] || saved.pages[redraw].zh}</p>
          <Adult t={t} art checked={agreed} onChange={agree} />
          <label>
            {t(
              '本页纠错（可选，仅填虚构内容，随本页发送给 OpenAI）',
              'Optional page correction sent to OpenAI. Fictional details only.',
            )}
            <TextField
              multiline
              value={correction}
              onChange={(e) => correct(e.target.value)}
              placeholder={t('例如，保留小刺猬，去掉天空中的月亮', 'Keep the hedgehog. Remove the Moon.')}
            />
            <small>{correction.length} / 120</small>
          </label>
          <p>
            {t(
              '本次重绘 1 张，最多 2 次请求。成功后替换这一页，其他页保持原样。',
              'One illustration, up to two requests. Only this page will be replaced, and only if the new image succeeds.',
            )}
          </p>
          <div className="actions">
            <Button variant="secondary" onClick={() => ask(null)} data-first>
              {t('取消', 'Cancel')}
            </Button>
            <Button
              variant="primary"
              disabled={!canPaint || correction.length > 120}
              onClick={() => paint(redraw, true)}
            >
              {t('确认重绘', 'Redraw')}
            </Button>
          </div>
        </Dialog>
      )}
    </main>
  )
}
