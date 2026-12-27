import { useState } from 'react'
import { readLearning, saveLearning } from './learning.js'
export function useLearning() {
  const [index, select] = useState(0)
  const [data, setData] = useState(() => {
    try {
      return readLearning(localStorage)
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
    save,
    failed: failed || !data,
    reset() {
      setData([[], [], []])
      select(0)
      fail(false)
    },
  }
}
