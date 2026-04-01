# AI SDLC Agent

An AI-powered agent that automates the Software Development Lifecycle using MCP (Model Context Protocol) servers for Jira, GitHub, and local development.

## Project Structure

```
├── api/                  # API layer (HTTP server + CLI entry points)
│   ├── server.js         # Express API server (SSE streaming)
│   └── cli.js            # Interactive CLI entry point
│
├── backend/              # Core business logic
│   ├── agent/            # Agent orchestrator
│   │   └── agent-controller.js
│   ├── mcp-client/       # Generic MCP client (stdio transport)
│   │   └── mcp-client.js
│   ├── mcp-servers/      # MCP server implementations
│   │   ├── jira-mcp-server.js
│   │   └── github-mcp-server.js
│   ├── services/         # High-level service wrappers
│   │   ├── jira-service.js
│   │   ├── github-service.js
│   │   ├── code-generator.js
│   │   └── local-execution-service.js
│   └── utils/
│       └── logger.js
│
├── frontend/             # React dashboard (Vite)
│   ├── src/
│   │   ├── App.jsx
│   │   └── components/
│   │       ├── Header.jsx
│   │       ├── RequirementForm.jsx
│   │       ├── PhaseTracker.jsx
│   │       ├── LogStream.jsx
│   │       └── ResultPanel.jsx
│   ├── package.json
│   └── vite.config.js
│
├── mcp-config.json       # MCP server definitions
├── .env.example          # Environment variable template
├── package.json          # Root dependencies
└── README.md
```

## SDLC Workflow

The agent automates 5 phases:

1. **Requirement Analysis** – Creates Jira tickets from your business requirement
2. **System Design** – Selects tech stack, defines architecture
3. **Implementation** – Generates code, pushes to GitHub branch
4. **Testing** – Runs `npm install` and `npm test`
5. **Deployment** – Starts the app locally

## Setup

```bash
# 1. Install dependencies
npm install
cd frontend && npm install && cd ..

# 2. Configure environment
cp .env.example .env
# Edit .env with your Jira and GitHub tokens

# 3. Run via CLI
npm start

# 4. Or run via API + Frontend
npm run server          # API on http://localhost:4000
npm run dev:frontend    # Frontend on http://localhost:5173
```

## API Endpoints

| Method | Endpoint          | Description                          |
|--------|-------------------|--------------------------------------|
| POST   | `/api/run-agent`  | Start SDLC workflow (SSE stream)     |
| GET    | `/api/status`     | Get current/last run status          |
| POST   | `/api/stop-agent` | Stop running agent                   |

## Environment Variables

See `.env.example` for all required variables. You need:

- **Jira**: `JIRA_BASE_URL`, `JIRA_EMAIL`, `JIRA_API_TOKEN`, `JIRA_PROJECT_KEY`
- **GitHub**: `GITHUB_TOKEN`, `GITHUB_OWNER`, `GITHUB_REPO`
