import { useState, useRef, useCallback } from 'react'
import Header from './components/Header.jsx'
import RequirementForm from './components/RequirementForm.jsx'
import PhaseTracker from './components/PhaseTracker.jsx'
import LogStream from './components/LogStream.jsx'
import ResultPanel from './components/ResultPanel.jsx'
import './App.css'

const PHASES = [
  { id: 1, name: 'Requirement Analysis', icon: '📋' },
  { id: 2, name: 'System Design', icon: '🏗️' },
  { id: 3, name: 'Implementation', icon: '💻' },
  { id: 4, name: 'Testing', icon: '🧪' },
  { id: 5, name: 'Deployment', icon: '🚀' },
]

function App() {
  const [status, setStatus] = useState('idle') // idle | running | completed | failed
  const [logs, setLogs] = useState([])
  const [result, setResult] = useState(null)
  const [currentPhase, setCurrentPhase] = useState(null)
  const [completedPhases, setCompletedPhases] = useState([])
  const abortRef = useRef(null)

  const handleRun = useCallback(async (requirement) => {
    setStatus('running')
    setLogs([])
    setResult(null)
    setCurrentPhase(null)
    setCompletedPhases([])

    const abortController = new AbortController()
    abortRef.current = abortController

    try {
      const response = await fetch('/api/run-agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requirement }),
        signal: abortController.signal,
      })

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const jsonStr = line.slice(6)
          if (!jsonStr) continue

          try {
            const event = JSON.parse(jsonStr)

            if (event.type === 'log') {
              setLogs((prev) => [...prev, event.data])

              // Detect phase transitions from log messages
              const phase = event.data.phase
              if (phase) {
                const phaseMatch = PHASES.find(
                  (p) => phase.toLowerCase().includes(p.name.toLowerCase())
                )
                if (phaseMatch) {
                  setCurrentPhase(phaseMatch.id)
                  setCompletedPhases((prev) => {
                    const prevPhases = PHASES.filter((p) => p.id < phaseMatch.id)
                    return [...new Set([...prev, ...prevPhases.map((p) => p.id)])]
                  })
                }
              }
            } else if (event.type === 'result') {
              setResult(event.data)
              setStatus('completed')
              setCompletedPhases(PHASES.map((p) => p.id))
              setCurrentPhase(null)
            } else if (event.type === 'error') {
              setResult(event.data?.partialResult || null)
              setStatus('failed')
            }
          } catch {
            // skip malformed JSON
          }
        }
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        setStatus('failed')
      }
    }
  }, [])

  const handleStop = useCallback(async () => {
    if (abortRef.current) {
      abortRef.current.abort()
    }
    try {
      await fetch('/api/stop-agent', { method: 'POST' })
    } catch {
      // ignore
    }
    setStatus('idle')
  }, [])

  return (
    <div className="app">
      <Header />
      <main className="main">
        <div className="main-grid">
          <div className="left-column">
            <RequirementForm
              onRun={handleRun}
              onStop={handleStop}
              status={status}
            />
            <PhaseTracker
              phases={PHASES}
              currentPhase={currentPhase}
              completedPhases={completedPhases}
              status={status}
            />
            {result && <ResultPanel result={result} status={status} />}
          </div>
          <div className="right-column">
            <LogStream logs={logs} status={status} />
          </div>
        </div>
      </main>
    </div>
  )
}

export default App
