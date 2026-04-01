import { useEffect, useRef } from 'react'
import './LogStream.css'

function LogStream({ logs, status }) {
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [logs])

  const getLevelClass = (level) => {
    if (level === 'error') return 'log-error'
    if (level === 'warn') return 'log-warn'
    return 'log-info'
  }

  return (
    <div className="card log-stream">
      <div className="log-header">
        <h2 className="card-title">🖥️ Agent Logs</h2>
        {status === 'running' && (
          <span className="log-live">
            <span className="live-dot" /> LIVE
          </span>
        )}
        <span className="log-count">{logs.length} entries</span>
      </div>
      <div className="log-container">
        {logs.length === 0 ? (
          <div className="log-empty">
            Waiting for agent logs...
          </div>
        ) : (
          logs.map((log, i) => (
            <div key={i} className={`log-entry ${getLevelClass(log.level)}`}>
              <span className="log-time">
                {new Date(log.timestamp).toLocaleTimeString()}
              </span>
              <span className="log-phase">[{log.phase}]</span>
              <span className="log-message">{log.message}</span>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  )
}

export default LogStream
