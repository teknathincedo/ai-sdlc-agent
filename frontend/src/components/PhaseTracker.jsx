import './PhaseTracker.css'

function PhaseTracker({ phases, currentPhase, completedPhases, status }) {
  const getPhaseStatus = (phaseId) => {
    if (completedPhases.includes(phaseId)) return 'completed'
    if (currentPhase === phaseId) return 'active'
    return 'pending'
  }

  return (
    <div className="card phase-tracker">
      <h2 className="card-title">📊 SDLC Phases</h2>
      <div className="phases">
        {phases.map((phase, index) => {
          const phaseStatus = getPhaseStatus(phase.id)
          return (
            <div key={phase.id} className="phase-row">
              <div className={`phase-indicator ${phaseStatus}`}>
                {phaseStatus === 'completed' ? '✓' : 
                 phaseStatus === 'active' ? '●' : (index + 1)}
              </div>
              <div className="phase-info">
                <span className={`phase-name ${phaseStatus}`}>
                  {phase.icon} {phase.name}
                </span>
              </div>
              {phaseStatus === 'active' && (
                <div className="phase-spinner" />
              )}
            </div>
          )
        })}
      </div>
      {status === 'idle' && (
        <p className="phase-hint">Enter a requirement and run the agent to start.</p>
      )}
    </div>
  )
}

export default PhaseTracker
