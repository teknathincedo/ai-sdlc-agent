import './Header.css'

function Header() {
  return (
    <header className="header">
      <div className="header-content">
        <div className="header-brand">
          <span className="header-icon">🤖</span>
          <div>
            <h1 className="header-title">AI SDLC Agent</h1>
            <p className="header-subtitle">Automated Software Development Lifecycle</p>
          </div>
        </div>
        <div className="header-badges">
          <span className="badge badge-jira">Jira</span>
          <span className="badge badge-github">GitHub</span>
          <span className="badge badge-dev">Local Dev</span>
        </div>
      </div>
    </header>
  )
}

export default Header
