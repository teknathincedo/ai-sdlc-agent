import { useState } from 'react'
import './RequirementForm.css'

function RequirementForm({ onRun, onStop, status }) {
  const [requirement, setRequirement] = useState('')
  const isRunning = status === 'running'

  const handleSubmit = (e) => {
    e.preventDefault()
    if (requirement.trim() && !isRunning) {
      onRun(requirement.trim())
    }
  }

  return (
    <div className="card requirement-form">
      <h2 className="card-title">📝 Business Requirement</h2>
      <form onSubmit={handleSubmit}>
        <textarea
          className="requirement-input"
          value={requirement}
          onChange={(e) => setRequirement(e.target.value)}
          placeholder="Enter your business requirement...&#10;e.g., Create a simple Node.js hello world web application."
          rows={4}
          disabled={isRunning}
        />
        <div className="form-actions">
          {!isRunning ? (
            <button
              type="submit"
              className="btn btn-primary"
              disabled={!requirement.trim()}
            >
              🚀 Run Agent
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-danger"
              onClick={onStop}
            >
              ⏹ Stop Agent
            </button>
          )}
          {status === 'completed' && (
            <span className="status-badge status-completed">✓ Completed</span>
          )}
          {status === 'failed' && (
            <span className="status-badge status-failed">✕ Failed</span>
          )}
        </div>
      </form>
    </div>
  )
}

export default RequirementForm
