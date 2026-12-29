import { useEffect, useState } from 'react'
import {
  learners,
  lessonInterests,
  readLearning,
  saveLearning,
  readSettings,
  saveSettings,
  settingKey,
} from './learning.js'
const interestKey = (i) => 'kb-skip-interest-' + i
export function useLearning() {
  const [index, setIndex] = useState(() => {
    try {
      const i = Number(sessionStorage.getItem('kb-active-learner'))
      return [0, 1, 2].includes(i) ? i : 0
    } catch {
      return 0
    }
  })
  function select(i) {
    setIndex(i)
    try {
      sessionStorage.setItem('kb-active-learner', String(i))
    } catch {
      /* Selection still works without storage. */
    }
  }
  // Opting out applies to this tab and learner, including after a refresh.
  // The preference itself remains available to a parent who checks it again.
  const [disabled, setDisabled] = useState(() =>
    learners.map((_, i) => {
      try {
        return sessionStorage.getItem(interestKey(i)) === '1'
      } catch {
        return false
      }
    }),
  )
  function setInterestEnabled(enabled) {
    setDisabled((prev) => prev.map((flag, i) => (i === index ? !enabled : flag)))
    try {
      if (enabled) sessionStorage.removeItem(interestKey(index))
      else sessionStorage.setItem(interestKey(index), '1')
    } catch {
      /* Keep the current selection in memory. */
    }
  }
  const [data, setData] = useState(() => {
    try {
      return readLearning(localStorage)
    } catch {
      return null
    }
  })
  const [settings, setSettings] = useState(() => {
    try {
      return readSettings(localStorage)
    } catch {
      return null
    }
  })
  const [failed, fail] = useState(false)
  useEffect(() => {
    // A profile can also be edited or cleared in another tab on this site.
    function refreshSettings(event) {
      if (event.key !== settingKey && event.key !== null) return
      try {
        setSettings(readSettings(localStorage))
      } catch {
        setSettings(null)
      }
    }
    window.addEventListener('storage', refreshSettings)
    return () => window.removeEventListener('storage', refreshSettings)
  }, [])
  function save(record) {
    try {
      setData(saveLearning(localStorage, index, record))
      fail(false)
      return true
    } catch {
      fail(true)
      return false
    }
  }
  return {
    index,
    select,
    records: data?.[index] || [],
    data,
    settings,
    profile: settings?.[index],
    usesInterest: (i) => !disabled[i],
    setInterestEnabled,
    practiceInterest: lessonInterests(settings?.[index], '', !disabled[index]).motif,
    configure(prefs) {
      try {
        setSettings(saveSettings(localStorage, index, prefs))
        fail(false)
        return true
      } catch {
        fail(true)
        return false
      }
    },
    save,
    failed: failed || !data || !settings,
    reload() {
      const fresh = readSettings(localStorage)
      setSettings(fresh)
      setData(readLearning(localStorage))
      return fresh
    },
    reset() {
      setData([[], [], []])
      setSettings(readSettings(localStorage))
      setDisabled(learners.map(() => false))
      try {
        learners.forEach((_, i) => sessionStorage.removeItem(interestKey(i)))
      } catch {}
      select(0)
      fail(false)
    },
  }
}
