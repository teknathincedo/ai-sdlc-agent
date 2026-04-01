/**
 * Jira MCP Server
 * 
 * Exposes Jira operations as MCP tools:
 *   - create_issue: Create a Jira issue (Story/Task/Sub-task)
 *   - transition_issue: Move issue to a new status
 *   - add_comment: Add a comment to an issue
 *   - get_issue: Retrieve issue details
 *   - list_transitions: List available transitions for an issue
 */

const { Server } = require("@modelcontextprotocol/sdk/server/index.js");
const { StdioServerTransport } = require("@modelcontextprotocol/sdk/server/stdio.js");
const {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} = require("@modelcontextprotocol/sdk/types.js");
const axios = require("axios");

// ── Configuration ────────────────────────────────────────────
const JIRA_BASE_URL = process.env.JIRA_BASE_URL;
const JIRA_EMAIL    = process.env.JIRA_EMAIL;
const JIRA_API_TOKEN = process.env.JIRA_API_TOKEN;
const JIRA_PROJECT_KEY = process.env.JIRA_PROJECT_KEY || "SDLC";

function jiraClient() {
  const token = Buffer.from(`${JIRA_EMAIL}:${JIRA_API_TOKEN}`).toString("base64");
  return axios.create({
    baseURL: `${JIRA_BASE_URL}/rest/api/3`,
    headers: {
      Authorization: `Basic ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    timeout: 30000,
  });
}

// ── Tool Implementations ─────────────────────────────────────

async function createIssue({ projectKey, summary, description, issueType, parentKey, acceptanceCriteria }) {
  const client = jiraClient();
  const fields = {
    project: { key: projectKey || JIRA_PROJECT_KEY },
    summary,
    description: {
      type: "doc",
      version: 1,
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: description || "" }],
        },
      ],
    },
    issuetype: { name: issueType || "Task" },
  };

  if (parentKey) {
    fields.parent = { key: parentKey };
  }

  const response = await client.post("/issue", { fields });
  const issueKey = response.data.key;

  // Add acceptance criteria as a comment if provided
  if (acceptanceCriteria) {
    await addComment({
      issueKey,
      body: `**Acceptance Criteria:**\n${acceptanceCriteria}`,
    });
  }

  return { key: issueKey, id: response.data.id, self: response.data.self };
}

async function transitionIssue({ issueKey, statusName }) {
  const client = jiraClient();

  // First get available transitions
  const { data } = await client.get(`/issue/${issueKey}/transitions`);
  // Try exact match first, then partial/contains match
  const target = statusName.toLowerCase();
  let transition = data.transitions.find(
    (t) => t.name.toLowerCase() === target
  );
  if (!transition) {
    transition = data.transitions.find(
      (t) => t.name.toLowerCase().includes(target) || target.includes(t.name.toLowerCase())
    );
  }

  if (!transition) {
    const available = data.transitions.map((t) => t.name).join(", ");
    throw new Error(
      `Transition "${statusName}" not found for ${issueKey}. Available: ${available}`
    );
  }

  await client.post(`/issue/${issueKey}/transitions`, {
    transition: { id: transition.id },
  });

  return { issueKey, newStatus: statusName, transitionId: transition.id };
}

async function addComment({ issueKey, body }) {
  const client = jiraClient();
  const response = await client.post(`/issue/${issueKey}/comment`, {
    body: {
      type: "doc",
      version: 1,
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: body }],
        },
      ],
    },
  });
  return { id: response.data.id, issueKey };
}

async function getIssue({ issueKey }) {
  const client = jiraClient();
  const { data } = await client.get(`/issue/${issueKey}`);
  return {
    key: data.key,
    summary: data.fields.summary,
    status: data.fields.status.name,
    issueType: data.fields.issuetype.name,
    description: data.fields.description,
  };
}

async function listTransitions({ issueKey }) {
  const client = jiraClient();
  const { data } = await client.get(`/issue/${issueKey}/transitions`);
  return data.transitions.map((t) => ({ id: t.id, name: t.name }));
}

// ── MCP Server Setup ─────────────────────────────────────────

const server = new Server(
  { name: "jira-mcp-server", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "create_issue",
      description: "Create a Jira issue (Story, Task, or Sub-task)",
      inputSchema: {
        type: "object",
        properties: {
          projectKey:         { type: "string", description: "Jira project key" },
          summary:            { type: "string", description: "Issue title" },
          description:        { type: "string", description: "Issue description" },
          issueType:          { type: "string", description: "Issue type: Story, Task, Sub-task", default: "Task" },
          parentKey:          { type: "string", description: "Parent issue key (for sub-tasks)" },
          acceptanceCriteria: { type: "string", description: "Acceptance criteria text" },
        },
        required: ["summary"],
      },
    },
    {
      name: "transition_issue",
      description: "Transition a Jira issue to a new status (e.g. In Progress, Done)",
      inputSchema: {
        type: "object",
        properties: {
          issueKey:   { type: "string", description: "Issue key, e.g. SDLC-1" },
          statusName: { type: "string", description: "Target status name, e.g. In Progress, Done" },
        },
        required: ["issueKey", "statusName"],
      },
    },
    {
      name: "add_comment",
      description: "Add a comment to a Jira issue",
      inputSchema: {
        type: "object",
        properties: {
          issueKey: { type: "string", description: "Issue key" },
          body:     { type: "string", description: "Comment text" },
        },
        required: ["issueKey", "body"],
      },
    },
    {
      name: "get_issue",
      description: "Retrieve details of a Jira issue",
      inputSchema: {
        type: "object",
        properties: {
          issueKey: { type: "string", description: "Issue key" },
        },
        required: ["issueKey"],
      },
    },
    {
      name: "list_transitions",
      description: "List available status transitions for a Jira issue",
      inputSchema: {
        type: "object",
        properties: {
          issueKey: { type: "string", description: "Issue key" },
        },
        required: ["issueKey"],
      },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    let result;
    switch (name) {
      case "create_issue":
        result = await createIssue(args);
        break;
      case "transition_issue":
        result = await transitionIssue(args);
        break;
      case "add_comment":
        result = await addComment(args);
        break;
      case "get_issue":
        result = await getIssue(args);
        break;
      case "list_transitions":
        result = await listTransitions(args);
        break;
      default:
        throw new Error(`Unknown tool: ${name}`);
    }
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  } catch (error) {
    const msg = error.response?.data?.errors
      ? JSON.stringify(error.response.data.errors)
      : error.message;
    return { content: [{ type: "text", text: `Error: ${msg}` }], isError: true };
  }
});

// ── Start ────────────────────────────────────────────────────
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Jira MCP Server running on stdio");
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
