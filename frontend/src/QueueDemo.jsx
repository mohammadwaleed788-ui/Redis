import { useEffect, useState } from 'react'

export default function QueueDemo() {
  const base = import.meta.env.VITE_API_BASE_URL
  const [stats, setStats] = useState({ queued: 0, processing: 0, concurrency: 5 })
  const [duration, setDuration] = useState(2000)
  const [count, setCount] = useState(1)

  const loadStats = async () => {
    const res = await fetch(`${base}/api/queue/stats`)
    const data = await res.json()
    setStats(data)
  }

  useEffect(() => {
    loadStats()
    const id = setInterval(loadStats, 1000)
    return () => clearInterval(id)
  }, [])

  const enqueue = async () => {
    const tasks = Array.from({ length: Number(count) || 1 }, () => ({ payload: { foo: 'bar' }, durationMs: Number(duration) }))
    for (const t of tasks) {
      await fetch(`${base}/api/queue/enqueue`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(t),
      })
    }
    await loadStats()
  }

  return (
    <div className="card">
      <h2>Redis Queue Demo</h2>
      <p>Concurrency: {stats.concurrency}</p>
      <p>Processing: {stats.processing} | Queued: {stats.queued}</p>

      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <label>Task duration (ms): </label>
        <input type="number" value={duration} onChange={(e) => setDuration(e.target.value)} />
        <label>Count: </label>
        <input type="number" value={count} onChange={(e) => setCount(e.target.value)} />
        <button onClick={enqueue}>Enqueue</button>
      </div>
    </div>
  )
}
