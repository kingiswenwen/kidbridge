import { useState } from 'react'
import { readLearning, saveLearning, readSettings, saveSettings } from './learning.js'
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
      select(0)
      fail(false)
    },
  }
}
