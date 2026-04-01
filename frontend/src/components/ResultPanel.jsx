import './ResultPanel.css'

function ResultPanel({ result, status }) {
  if (!result) return null

  return (
    <div className="card result-panel">
      <h2 className="card-title">
        {status === 'completed' ? '✅ Results' : '⚠️ Partial Results'}
      </h2>

      {result.error && (
        <div className="result-error">
          Error: {result.error}
        </div>
      )}

      {result.localProjectUrl && (
        <div className="result-section">
          <h3 className="result-label">🌐 Live URL</h3>
          <a
            href={result.localProjectUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="result-link"
          >
            {result.localProjectUrl}
          </a>
        </div>
      )}

      {result.githubBranch && (
        <div className="result-section">
          <h3 className="result-label">🔀 GitHub Branch</h3>
          <span className="result-value">{result.githubBranch}</span>
          {result.githubRepoUrl && (
            <a
              href={result.githubRepoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="result-link-small"
            >
              View Repository →
            </a>
          )}
        </div>
      )}

      {result.jiraTickets && result.jiraTickets.length > 0 && (
        <div className="result-section">
          <h3 className="result-label">🎫 Jira Tickets</h3>
          <div className="ticket-list">
            {result.jiraTickets.map((ticket) => (
              <div key={ticket.key} className="ticket-item">
                <a
                  href={ticket.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ticket-key"
                >
                  {ticket.key}
                </a>
                <span className="ticket-summary">{ticket.summary}</span>
                <span className={`ticket-status ticket-status-${ticket.status?.toLowerCase().replace(/\s+/g, '-')}`}>
                  {ticket.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default ResultPanel
