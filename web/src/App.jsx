import { Button, Link } from './Controls'
import { classroomLesson } from './practiceSetting'
import { clearProgress } from './courseProgress'
import { useFamilySync } from './FamilySync.jsx'
import { useLearning } from './useLearning'
import { practiceFor, nextBrief } from './learning'
import { translatePlan, topicLanguage } from './lessonLanguage'
import { currentLesson, isLocal } from './contentPolicy'
import { LegacyShelf } from './LegacyShelf'
import { edition } from '../../server/taskBrief.mjs'
import { lessonBlocked, storyBlocked } from './quotaText'
import { resumePage } from './readingProgress'
import { lessonAge } from './lessonAge'
import { forgetImages, warmImage, pageFor } from './BookImage'
import React, { useState, useEffect, useRef, Suspense } from 'react'
import { DelayedStatus, routeModule } from './routeLoading'
import {
  useFamilyTrial,
  useGeneration,
  JobNotice,
  clearForms,
  draft,
  remember,
  familyDraft,
} from './Generation'
import { Home } from './Home'
// Profiles read the current on-device summary immediately. A separate lazy
// boundary here suspended even when the lesson had loaded the report already.
import { Family } from './LearningReport'
import { Account, useOwner, ConnectionNotice } from './Owner'
import { Footer, Info, CreateHub } from './Info'
import { ErrorNote } from './Commons'
import { SpeechLifecycle, ManualNarration } from './Voice'
import { stopSpeech } from './speech'
import {
  preferences,
  localeFor,
  parseRoute,
  region,
  olderBand,
  fileBase,
  favoriteKey,
  preferenceKey,
  courseKey,
  safeList,
  validLesson,
  updateItem,
} from './guide'
import { catalogs, slides } from './materials'
import { featured, aiEnabled } from './catalog'
import { shelf, approvedBook } from './library'
import { Globe } from '@phosphor-icons/react'
import { stepPrompt } from './lessons'

const subjects = routeModule(() => import('./Subjects'))
const navModules = {
  library: routeModule(() => import('./Collection')),
  subjects,
  activities: subjects,
  stories: routeModule(() => import('./Stories')),
  plan: routeModule(() => import('./LessonBuilder')),
}
const discovery = routeModule(() => import('./Discovery'))
const player = routeModule(() => import('./LessonPlayer'))
const Library = navModules.library.page('Library')
const Subjects = subjects.page('Subjects')
const Stories = navModules.stories.page('Stories')
const Builder = navModules.plan.page()
const Sample = discovery.page('Sample')
const CoachLesson = discovery.page('CoachLesson')
const QuickLesson = player.page('QuickLesson')
const Lesson = player.page('Lesson')
// Keep a footer the visitor has scrolled to in view while a skeleton is
// replaced by a taller page. Never change the normal top-of-page position
// or carry an offset into a different route.
function watchLoadingFooter() {
  const route = location.href
  let top
  function rememberFooter() {
    const y = document.querySelector('.siteFooter')?.getBoundingClientRect().top
    top = window.scrollY > 0 && y < window.innerHeight ? y : null
  }
  rememberFooter()
  window.addEventListener('scroll', rememberFooter, { passive: true })
  return () => {
    window.removeEventListener('scroll', rememberFooter)
    if (top === null) return
    queueMicrotask(() => {
      if (location.href !== route || !window.scrollY) return
      const footer = document.querySelector('.siteFooter')
      if (footer) window.scrollBy(0, footer.getBoundingClientRect().top - top)
    })
  }
}
const restoreOpeningFooter = watchLoadingFooter()
function RouteWait({ t, view, since }) {
  React.useLayoutEffect(watchLoadingFooter, [])
  const label =
    {
      library: t('我的内容加载中……', 'Loading my content…'),
      plan: t('备课页面加载中……', 'Loading the lesson planner…'),
      outline: t('课程大纲加载中……', 'Loading the outline…'),
      preview: t('正在打开课程审核……', 'Opening lesson review…'),
      trial: t('正在打开互动题……', 'Opening the activities…'),
    }[view] || t('加载中……', 'Loading…')
  return (
    <DelayedStatus since={since}>
      <div className="routeWait" role="status">
        {label}
        <div className="waitRows" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </div>
      </div>
    </DelayedStatus>
  )
}

class RouteBoundary extends React.Component {
  state = { error: false }
  static getDerivedStateFromError() {
    return { error: true }
  }
  render() {
    if (!this.state.error) return this.props.children
    const { t } = this.props
    return (
      <main className="sheet center">
        <h1>{t('页面没能打开', 'Page failed to load')}</h1>
        <p className="subtitle">
          {t(
            '请检查网络后重新加载。已保存的内容会保留。',
            'Check the connection and try again. Saved content is kept.',
          )}
        </p>
        <Button variant="primary" onClick={() => location.reload()}>
          {t('重新加载', 'Reload')}
        </Button>
        <Link className="back" href="#home">
          {t('回首页', 'Home')}
        </Link>
      </main>
    )
  }
}
const initial = preferences()
const isEnglish = localeFor(location.search, initial.language, region) === 'en'
const initialBand = initial.age ? { older: olderBand(initial.age) } : null
const seed = {
  index: 0,
  topic: '',
  custom: '',
  mode: 0,
  older: initialBand?.older ?? true,
  en: isEnglish,
}
function loadLibrary() {
  return {
    lessons: safeList(courseKey).filter(validLesson),
    favorites: safeList(favoriteKey).filter((v) => typeof v === 'string'),
  }
}
export function App() {
  React.useLayoutEffect(() => {
    restoreOpeningFooter()
  }, [])
  const owner = useOwner()
  const learning = useLearning()
  const [en, setEn] = useState(isEnglish)
  const [resume] = useState(() =>
    aiEnabled ? familyDraft(draft('job-family'), learning.index, isEnglish) : null,
  )
  const [age, ageState] = useState(resume?.form.ageYears ?? initial.age)
  const [previousAge, setPreviousAge] = useState(null)
  const ageRef = useRef(age)
  ageRef.current = age
  const sampleBand = age ? { older: olderBand(age) } : null
  const [form, setForm] = useState(seed)
  const [plannedPractice, setPractice] = useState(null)
  const [recommendation, setRecommendation] = useState(null)
  const questionKey = (owner.session ? 'owner' : learning.index) + (en ? '-en' : '-zh')
  const [questions, setQuestions] = useState(() => (resume ? { [questionKey]: resume.form.topic } : {}))
  const [local, refresh] = useState(loadLibrary)
  const [{ route, since }, setRoute] = useState(() => ({
    route: parseRoute(location.hash),
    since: Number(document.documentElement?.dataset?.launchStart ?? performance.now()),
  }))
  const [error, show] = useState('')
  const [view, id, readOnOpen] = route
  const sync = useFamilySync(learning, view, setAge)
  // Load the public JS while verifying the cookie. No private draft is read here.
  useEffect(() => {
    if (!owner.pending) return
    if (view === 'library') navModules.library.preload()
    if (['plan', 'outline', 'preview'].includes(view)) navModules.plan.preload()
    if (view === 'trial') discovery.preload()
    if (view === 'studio' || view === 'stories') navModules.stories.preload()
  }, [view, owner.pending])
  const familyTrial = useFamilyTrial(owner, view)
  const generation = useGeneration(owner, go, view, id, familyTrial, learning.index)
  // Fetch the next screen while the family job runs. Never start a job
  // or read saved content as part of a speculative module import.
  const preparingLesson = generation.busy('plan')
  useEffect(() => {
    if (preparingLesson) navModules.plan.preload()
  }, [preparingLesson])
  // Touch navigation has no hover lead time. Give the first screen priority
  // and skip speculative downloads on metered or slow connections.
  useEffect(() => {
    if (view !== 'home') return
    const network = navigator.connection
    if (network?.saveData || /2g|3g/.test(network?.effectiveType)) return
    const warm = () => {
      navModules.library.preload()
      subjects.preload()
      navModules.stories.preload()
    }
    let timer
    const afterLoad = () => { timer = window.setTimeout(warm, 800) }
    if (document.readyState === 'complete') afterLoad()
    else window.addEventListener('load', afterLoad, { once: true })
    return () => {
      window.removeEventListener('load', afterLoad)
      window.clearTimeout(timer)
    }
  }, [view])
  const pendingRequest = familyDraft(
    owner.pending ? resume : generation.jobs.find((j) => j.family),
    learning.index,
    en,
  )
  const question = questions[questionKey] ?? pendingRequest?.form.topic
  const restored = useRef(false)
  useEffect(() => {
    if (!owner.session) return
    if (!restored.current) {
      restored.current = true
      const saved = draft('current-plan')
      if (
        view === 'plan' &&
        form === seed &&
        saved &&
        [0, 1, 2].includes(saved.index) &&
        typeof saved.custom === 'string' &&
        typeof saved.topic === 'string'
      ) {
        const restoredPlan =
          saved.languagePicked || saved.remix
            ? saved
            : translatePlan(saved, topicLanguage(saved.topic, saved.en))
        setForm({ ...restoredPlan, older: lessonAge(sampleBand, saved, olderBand(age)) })
        return
      }
    }
    if (view === 'plan') remember('current-plan', form)
  }, [!!owner.session, form, view])
  const readNext = useRef(null)
  const [storySeed, prepare] = useState(null)
  const lastURL = useRef(location.href)
  const lastQuery = useRef(location.search)
  const wasOwner = useRef(false)
  const stage = useRef(null)
  const t = (zh, eng) => (en ? eng : zh)
  const live = !!owner.session?.ai && aiEnabled
  const accessible = local.lessons.filter(
    (b) =>
      owner.session ||
      b.origin === 'adaptive' ||
      b.familyTrial === true ||
      isLocal(b) ||
      (!b.tasks && !b.generationId),
  )
  const books = accessible.filter(currentLesson)
  const legacyLessons = accessible.filter((b) => !currentLesson(b))
  const archived = legacyLessons.find((b) => b.id === id)
  const active = books.find((b) => b.id === id)
  // Download the classroom while the parent reviews this lesson.
  useEffect(() => {
    if (active && (view === 'outline' || view === 'preview')) {
      if (active.coach) discovery.preload()
      else player.preload()
    }
  }, [view, active])
  const quick = view === 'today'
  const child = quick || (active && (view === 'trial' || (active.ready && ['play', 'read'].includes(view))))
  const publicStory = featured.find((b) => b.id === id)
  // Fetch the exact current page in parallel with the reader bundle.
  useEffect(() => {
    if (view === 'stories' && publicStory)
      warmImage(pageFor(publicStory, readOnOpen ? 0 : resumePage(publicStory, true)), 'high')
  }, [view, publicStory, readOnOpen])
  const reader =
    view === 'stories' &&
    (publicStory || (owner.session && shelf().some((b) => b.id === id && approvedBook(b))))
  const practice =
    view === 'activities'
      ? id === 'sequence' || slides.some(([key]) => key === id)
      : Object.hasOwn(catalogs, view) && catalogs[view].some(([key]) => key === id)
  const privateLoading =
    owner.pending &&
    (['trial', 'play', 'read'].includes(view) || (view === 'stories' && id && !['new', 'mine'].includes(id)))
  const immersed = !!(privateLoading || child || reader || practice || view === 'discover')
  function go(page, ref) {
    if (page !== 'home') setRecommendation(null)
    if (page !== 'discover') setPractice(null)
    const routeName = page === 'trial' ? 'parent-check' : page === 'preview' ? 'lesson-review' : page
    const dest = routeName + (ref ? '/' + ref : '')
    if (location.hash.slice(1) === dest) window.scrollTo(0, 0)
    else {
      // Do not leave audio playing until the asynchronous hashchange event.
      stopSpeech()
      if (history.state?.kbStep) {
        try {
          const { kbStep, ...rest } = history.state
          history.replaceState(rest, '', location.href)
        } catch {
          // Navigation still works if this browser limits history edits.
        }
      }
      location.hash = dest
    }
  }
  useEffect(() => {
    function sync(event) {
      if (event.key === preferenceKey && preferences().age !== ageRef.current) {
        setPreviousAge(ageRef.current)
        applyAge(preferences().age)
      }
      refresh(loadLibrary())
    }
    // Hash navigation may dispatch both events. History traversal across a
    // changed query string may dispatch only popstate, even when the hash differs.
    function stampLanguage(language) {
      history.replaceState({ ...history.state, kbLanguage: language }, '', location.href)
    }
    if (!history.state?.kbLanguage) stampLanguage(isEnglish ? 'en' : 'zh')
    function nav() {
      if (location.href === lastURL.current) return
      const [previous, filter] = parseRoute(new URL(lastURL.current).hash)
      lastURL.current = location.href
      const language = localeFor(location.search, history.state?.kbLanguage || preferences().language, region)
      if (!history.state?.kbLanguage) stampLanguage(language)
      if (location.search !== lastQuery.current) {
        lastQuery.current = location.search
        const english = language === 'en'
        setEn(english)
        setForm((old) => (old.remix ? old : translatePlan(old, english)))
      }
      stopSpeech()
      const [page, item] = parseRoute(location.hash)
      if (page === 'trial' && previous === 'library') {
        history.replaceState(
          { ...history.state, kbTrialLibrary: filter === 'lessons' ? 'lessons' : 'all' },
          '',
          location.href,
        )
      }
      const auto = page === 'stories' && !!item && readNext.current === item
      readNext.current = null
      setRoute({ route: [page, item, auto], since: performance.now() })
      window.scrollTo(0, 0)
      stage.current?.focus({ preventScroll: true })
    }
    window.addEventListener('popstate', nav)
    window.addEventListener('storage', sync)
    window.addEventListener('kb-library', sync)
    window.addEventListener('hashchange', nav)
    return () => {
      window.removeEventListener('popstate', nav)
      window.removeEventListener('storage', sync)
      window.removeEventListener('kb-library', sync)
      window.removeEventListener('hashchange', nav)
    }
  }, [])
  useEffect(() => {
    if (wasOwner.current && !owner.session) {
      forgetImages()
      clearForms()
      prepare(null)
      setQuestions({})
      setForm({ ...seed, en, older: sampleBand?.older ?? true })
      stopSpeech()
    }
    wasOwner.current = !!owner.session
  }, [owner.session, en, age])
  function trouble() {
    show(
      t('未能保存，请检查本机存储权限和空间。', 'Could not save changes. Check browser storage and space.'),
    )
    return false
  }
  function savePref(patch) {
    try {
      localStorage.setItem(preferenceKey, JSON.stringify({ ...preferences(), ...patch }))
    } catch {
      trouble()
    }
  }
  function applyAge(value) {
    ageState(value)
    setForm((previous) => ({ ...previous, older: !value || olderBand(value) }))
  }
  function setAge(value, undo = false) {
    if (value === age) return
    setPreviousAge(undo ? null : age)
    applyAge(value)
    savePref({ age: value })
  }
  function lang() {
    setRecommendation(null)
    const url = new URL(location.href)
    const code = en ? 'zh' : 'en'
    url.searchParams.set('lang', code)
    history.replaceState({ ...history.state, kbLanguage: code }, '', url)
    lastQuery.current = url.search
    lastURL.current = url.href
    stopSpeech()
    savePref({ language: code })
    setEn(!en)
    if (!form.remix) setForm(translatePlan(form, !en))
  }
  const ctx = {
    t,
    en,
    go,
    age,
    setAge,
    previousAge,
    learning,
    sync,
    practice: plannedPractice,
    practiceNext(report, interest = learning.practiceInterest) {
      const id = practiceFor(report)
      setPractice({ id, issue: report.issue, interest })
      go('discover', id)
    },
    recommendation,
    clearRecommendation: () => setRecommendation(null),
    continueLearning(report, brief = null) {
      const next = brief || nextBrief(report, en)
      const age = brief?.age || learning.profile?.age || report?.age
      if (age) setAge(age)
      setQuestions((prev) => ({ ...prev, [questionKey]: next.topic }))
      setRecommendation({
        ...next,
        index: learning.index,
        ...(report?.skipSavedInterest && { skipSavedInterest: true }),
      })
      go('home')
    },
    question,
    familyRequest: pendingRequest && pendingRequest.form.topic === question?.trim() ? pendingRequest : null,
    setQuestion(value) {
      setRecommendation(null)
      setQuestions((prev) => ({ ...prev, [questionKey]: value }))
    },
    sampleBand,
    lessonOlder: sampleBand?.older ?? true,
    owner,
    noLessons:
      live &&
      (owner.unreachable ||
        !owner.session.quota ||
        lessonBlocked(owner.session.quota) ||
        owner.session.quota.guidedLessons !== true ||
        owner.session.quota.planEdition !== edition ||
        !owner.session.features?.jobs),
    noStories: live && (owner.unreachable || storyBlocked(owner.session.quota)),
    generation,
    familyTrial,
    books,
    legacyLessons,
    live,
    libraryTrial: view === 'trial' && !!history.state?.kbTrialLibrary,
    endTrial(lessonId) {
      const from = history.state?.kbTrialLibrary
      if (from) go('library', from === 'lessons' ? 'lessons' : undefined)
      else go('preview', lessonId)
    },
    readOnOpen,
    listenBook(bookId) {
      readNext.current = bookId
      go('stories', bookId)
    },
    isInternational: region === 'international',
    aiCapable: aiEnabled,
    startTopic(topic, goal, older = form.older, lessonEnglish = en) {
      setForm({
        ...seed,
        en: lessonEnglish,
        older: lessonAge(sampleBand, { older }),
        topic: topic.trim(),
        custom: goal.trim(),
      })
      go('plan')
    },
    storySeed,
    clearStorySeed: () => prepare(null),
    stillSigned: owner.isCurrent,
    remake(book) {
      prepare(
        book.settings || {
          name: book.name || '',
          age: book.ageGroup === '5-6' ? 5 : 4,
          pages: book.pages.length,
          style: book.style,
        },
      )
      go('stories', 'new')
    },
    resetDevice() {
      generation.dismiss('family')
      learning.reset()
      forgetImages()
      clearForms()
      prepare(null)
      setQuestions({})
      ageState(0)
      setPreviousAge(null)
      setForm({ ...seed, en, older: true })
      show('')
      refresh(loadLibrary())
    },
    favorites: local.favorites,
    toggleFavorite(slug) {
      try {
        const old = JSON.parse(localStorage.getItem(favoriteKey) || '[]')
        if (!Array.isArray(old)) throw Error('invalid')
        const next = old.includes(slug) ? old.filter((v) => v !== slug) : [slug, ...old]
        localStorage.setItem(favoriteKey, JSON.stringify(next))
        refresh(loadLibrary())
      } catch {
        trouble()
      }
    },
    storeLesson(item) {
      try {
        if (!validLesson(item)) throw Error('invalid')
        updateItem(courseKey, item)
        return true
      } catch {
        return trouble()
      }
    },
    drop(item) {
      try {
        clearProgress(item)
        updateItem(courseKey, item, true)
      } catch {
        trouble()
      }
    },
    planAgain(b) {
      const { topic, custom, mode, index, en } = b
      setForm({ topic, custom, mode, older: lessonAge(sampleBand, b, form.older), index, en, remix: true })
      go('plan')
    },
  }
  const nav = [
    ['plan', live && !ctx.noLessons ? t('AI 备课', 'AI lessons') : t('家长备课', 'Plan a lesson')],
    ['subjects', t('学科乐园', 'Subjects')],
    ['activities', t('探索课堂', 'Explore')],
    ['stories', t('绘本馆', 'Stories')],
    ['library', t('我的内容', 'My content')],
  ]
  const selected = ['math', 'pinyin', 'english'].includes(view)
    ? 'subjects'
    : view === 'studio' ||
        (view === 'stories' && id === 'new') ||
        ['plan', 'preview', 'outline'].includes(view)
      ? 'plan'
      : view
  const current = nav.find(([key]) => key === selected)
  React.useLayoutEffect(() => {
    document.documentElement.lang = en ? 'en' : 'zh-CN'
    document.title =
      (view === 'activities' && !id
        ? t('科学探索课堂 · ', 'Science · ')
        : current
          ? current[1] + ' · '
          : '') + t('彩虹桥 KidBridge · 亲子互动课堂', 'KidBridge · Interactive lessons for families')
  }, [en, selected, view, id])
  const demo = { ...seed, en, older: !age || olderBand(age) }
  const review = ['preview', 'trial', 'play', 'read', 'outline'].includes(view)
  const waiting = <RouteWait t={t} view={view} since={since} />
  function content() {
    if (
      owner.pending &&
      (['create', 'account', 'data', 'plan', 'studio'].includes(view) ||
        (view === 'library' && id === 'books') ||
        (view === 'stories' && id && !publicStory))
    )
      return waiting
    if (view === 'home') return <Home ctx={ctx} />
    if (view === 'inquiry' || view === 'discover')
      return <Sample ctx={ctx} id={id} playing={view === 'discover'} />
    if (quick) return <QuickLesson ctx={ctx} form={demo} />
    if (view === 'family') return <Family ctx={ctx} />
    if (view === 'library') return <Library ctx={ctx} id={id} since={since} />
    if (['subjects', 'math', 'pinyin', 'english', 'activities'].includes(view))
      return <Subjects ctx={ctx} view={view} id={id} />
    if (view === 'stories' || view === 'studio') return <Stories ctx={ctx} id={id} edit={view === 'studio'} />
    if (owner.unreachable && !owner.session && ((review && !active) || view === 'account' || view === 'data'))
      return (
        <main className="sheet">
          <h1>{t('等待连接', 'Waiting for a connection')}</h1>
          <Button variant="secondary" onClick={() => go('home')}>
            {t('回首页', 'Home')}
          </Button>
        </main>
      )
    if (view === 'account') return <Account ctx={ctx} />
    if (['privacy', 'terms', 'data', 'about'].includes(view)) return <Info ctx={ctx} view={view} />
    if (view === 'plan') return <Builder view="plan" ctx={ctx} form={form} setForm={setForm} />
    if (view === 'create') return <CreateHub ctx={ctx} />
    if (review && archived)
      return (
        <main className="sheet">
          <h1>{t('此课已移出课堂', 'Lesson withdrawn')}</h1>
          <LegacyShelf ctx={ctx} lessons={[archived]} />
          <Button variant="secondary" onClick={() => go('library')}>
            {t('回到我的内容', 'My content')}
          </Button>
        </main>
      )
    if (review && active) {
      if (view === 'outline') return <Builder view="outline" ctx={ctx} b={active} />
      if (view === 'preview' || !child) return <Builder view="preview" ctx={ctx} b={active} />
      if (view === 'read' && !active.tasks && !active.index && !active.custom && !active.topic)
        return <Stories ctx={ctx} id="tree" />
      const lesson = classroomLesson(active)
      const playback = { ...lesson, lines: lesson.lines.map(stepPrompt) }
      if (active.coach)
        return <CoachLesson key={active.id + view} ctx={ctx} b={playback} trial={view === 'trial'} />
      return <Lesson ctx={ctx} b={playback} trial={view === 'trial'} />
    }
    if (review && owner.pending) return waiting
    return (
      <main className="sheet center empty">
        <h1>
          {review ? t('本机没有找到这节课', 'Lesson unavailable here') : t('找不到这一页', 'Page not found')}
        </h1>
        {review && (
          <p>
            {t(
              '请用备课时的浏览器打开。AI 作品需站长登录。',
              'Use the original browser. AI creations require owner sign-in.',
            )}
          </p>
        )}
        {review && !owner.session && aiEnabled && (
          <Button variant="secondary" onClick={() => owner.showLogin(true)}>
            {t('站长登录后重试', 'Owner sign-in')}
          </Button>
        )}
        <Button variant="primary" onClick={() => go(review ? 'library' : 'home')}>
          {review ? t('我的内容', 'My content') : t('返回首页', 'Home')}
        </Button>
      </main>
    )
  }
  return (
    <div className={en ? 'app en' : 'app'}>
      {!immersed && (
        <header>
          <Button className="skip" onClick={() => stage.current?.focus()}>
            {t('跳到内容', 'Skip to content')}
          </Button>
          <Button
            className="brand"
            onClick={() => go('home')}
            aria-label={t('彩虹桥 KidBridge 首页', 'KidBridge home')}
          >
            <img src={fileBase + '/logo.svg'} alt="" />
            {t('彩虹桥', 'KidBridge')} {!en && <span>KidBridge</span>}
          </Button>
          <nav aria-label={t('主导航', 'Main navigation')}>
            {nav.map(([key, name]) => (
              <Button
                key={key}
                aria-current={key === selected ? 'page' : undefined}
                onPointerEnter={navModules[key].preload}
                onFocus={navModules[key].preload}
                onClick={() => go(key)}
              >
                {name}
              </Button>
            ))}
          </nav>
          <Button className="lang" onClick={lang} aria-label={t('Switch to English', '切换为中文')}>
            <Globe />
            {t('EN', '中文')}
          </Button>
          {aiEnabled && owner.pending && owner.remembered && (
            <span
              className="accountPending skeleton topOwner"
              role="status"
              aria-label={t('账号', 'Account')}
            >
              {t('账号', 'Account')}
            </span>
          )}
          {aiEnabled &&
            !owner.pending &&
            (owner.session ? (
              <Button className="topOwner" title={owner.session.username} onClick={() => go('account')}>
                {t('账号', 'Account')}
              </Button>
            ) : owner.unreachable && owner.remembered ? (
              <Button className="topOwner" disabled={owner.checking} onClick={owner.refresh}>
                {t('重新连接', 'Reconnect')}
              </Button>
            ) : null)}
        </header>
      )}
      {!immersed && <ConnectionNotice ctx={ctx} />}
      {!immersed && <JobNotice ctx={ctx} />}
      {error && (
        <div className="saveError">
          <ErrorNote>{error}</ErrorNote>
          <Button variant="link" onClick={() => show('')}>
            {t('关闭', 'Close')}
          </Button>
        </div>
      )}
      <div className="stage" data-view={view} data-item={id} ref={stage} tabIndex="-1">
        <RouteBoundary key={route.join('/')} t={t}>
          <ManualNarration.Provider value={['trial', 'preview', 'discover'].includes(view)}>
            <Suspense fallback={waiting}>{content()}</Suspense>
          </ManualNarration.Provider>
        </RouteBoundary>
      </div>
      <Footer ctx={ctx} compact={immersed && !['trial', 'discover', 'today'].includes(view)} />
      <SpeechLifecycle />
    </div>
  )
}
