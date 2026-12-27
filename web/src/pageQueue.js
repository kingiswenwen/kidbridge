// The visible page starts outside this queue at high priority. Never let a
// slow neighbour block the last page, or queue an entire book on a metered link.
export function pageQueue(warm) {
  const pending = new Set()
  let queue = []
  function drain() {
    while (pending.size < 3 && queue.length) {
      const { url, priority } = queue.shift()
      if (pending.has(url)) continue
      pending.add(url)
      const done = () => {
        pending.delete(url)
        drain()
      }
      warm(url, priority).then(done, done)
    }
  }
  return (urls, current, saveData) => {
    const next = urls[current + 1]
    const order = saveData
      ? [next]
      : [next, urls.at(-1), ...urls.slice(current + 2), ...urls.slice(0, current).reverse()]
    queue = [...new Set(order)]
      .filter((url) => url && url !== urls[current] && !pending.has(url))
      .map((url) => ({ url, priority: url === next ? 'high' : 'low' }))
    drain()
    return () => {
      queue = []
    }
  }
}
