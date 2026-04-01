/**
 * GitHub MCP Server (using @octokit/rest)
 * 
 * Correct GitHub API workflow for repos that may only have README.md:
 *   Step 1: GET /repos/{owner}/{repo}/branches/{base} → commit.sha
 *   Step 2: POST /repos/{owner}/{repo}/git/refs       → create branch
 *   Step 3: PUT  /repos/{owner}/{repo}/contents/{path} → push files
 *
 * Tools:
 *   - get_repo_info
 *   - list_branches
 *   - create_branch
 *   - create_or_update_file
 *   - create_pull_request
 */

const { Server } = require("@modelcontextprotocol/sdk/server/index.js");
const { StdioServerTransport } = require("@modelcontextprotocol/sdk/server/stdio.js");
const {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} = require("@modelcontextprotocol/sdk/types.js");
const { Octokit } = require("@octokit/rest");

// ── Configuration ────────────────────────────────────────────
const GITHUB_TOKEN = process.env.GITHUB_TOKEN;
const GITHUB_OWNER = process.env.GITHUB_OWNER;
const GITHUB_REPO  = process.env.GITHUB_REPO;

function getOctokit() {
  return new Octokit({ auth: GITHUB_TOKEN });
}

// ── Tool Implementations ─────────────────────────────────────

async function getRepoInfo({ owner, repo }) {
  const octokit = getOctokit();
  const o = owner || GITHUB_OWNER;
  const r = repo || GITHUB_REPO;

  const { data } = await octokit.repos.get({ owner: o, repo: r });
  return {
    fullName: data.full_name,
    defaultBranch: data.default_branch,
    private: data.private,
    htmlUrl: data.html_url,
  };
}

async function listBranches({ owner, repo }) {
  const octokit = getOctokit();
  const o = owner || GITHUB_OWNER;
  const r = repo || GITHUB_REPO;

  const { data } = await octokit.repos.listBranches({ owner: o, repo: r });
  return data.map((b) => ({ name: b.name, sha: b.commit.sha }));
}

/**
 * Create a new branch from main (or the repo's default branch).
 *
 * Step 1: Fetch latest commit SHA of the base branch
 *   GET /repos/{owner}/{repo}/branches/{base}  →  commit.sha
 *
 * Step 2: Create a new ref pointing to that SHA
 *   POST /repos/{owner}/{repo}/git/refs
 *   Body: { ref: "refs/heads/{branchName}", sha: "<commit_sha>" }
 */
async function createBranch({ owner, repo, branchName, fromBranch }) {
  const octokit = getOctokit();
  const o = owner || GITHUB_OWNER;
  const r = repo || GITHUB_REPO;

  // Determine base branch: use provided, try "main", then fall back to repo default
  let baseBranch = fromBranch;
  if (!baseBranch) {
    // Try "main" first (most common for repos initialized with README.md)
    try {
      await octokit.repos.getBranch({ owner: o, repo: r, branch: "main" });
      baseBranch = "main";
    } catch {
      // If "main" doesn't exist, fall back to repo's default branch
      const { data: repoData } = await octokit.repos.get({ owner: o, repo: r });
      baseBranch = repoData.default_branch || "main";
    }
  }

  // Step 1: Fetch the latest commit SHA of the base branch
  const { data: branchData } = await octokit.repos.getBranch({
    owner: o,
    repo: r,
    branch: baseBranch,
  });
  const commitSha = branchData.commit.sha;

  // Step 2: Create the new branch ref
  const { data } = await octokit.git.createRef({
    owner: o,
    repo: r,
    ref: `refs/heads/${branchName}`,
    sha: commitSha,
  });

  return {
    ref: data.ref,
    sha: data.object.sha,
    baseBranch,
    branchName,
  };
}

/**
 * Create or update a file on a specific branch.
 *
 * PUT /repos/{owner}/{repo}/contents/{path}
 * Body: { message, content: base64, branch, sha? }
 *
 * Content is base64-encoded automatically:
 *   Buffer.from(content).toString("base64")
 */
async function createOrUpdateFile({ owner, repo, path, content, message, branch }) {
  const octokit = getOctokit();
  const o = owner || GITHUB_OWNER;
  const r = repo || GITHUB_REPO;

  // Check if file already exists to get its SHA (needed for update)
  let existingSha = null;
  try {
    const { data } = await octokit.repos.getContent({
      owner: o,
      repo: r,
      path,
      ref: branch,
    });
    existingSha = data.sha;
  } catch (e) {
    // 404 = file doesn't exist yet — fine for creation
    if (e.status !== 404) throw e;
  }

  const params = {
    owner: o,
    repo: r,
    path,
    message,
    content: Buffer.from(content).toString("base64"),
    branch,
  };
  if (existingSha) {
    params.sha = existingSha;
  }

  const { data } = await octokit.repos.createOrUpdateFileContents(params);
  return {
    path: data.content.path,
    sha: data.content.sha,
    htmlUrl: data.content.html_url,
    commitSha: data.commit.sha,
  };
}

async function createPullRequest({ owner, repo, title, body, head, base }) {
  const octokit = getOctokit();
  const o = owner || GITHUB_OWNER;
  const r = repo || GITHUB_REPO;

  const { data } = await octokit.pulls.create({
    owner: o,
    repo: r,
    title,
    body: body || "",
    head,
    base: base || "main",
  });

  return { number: data.number, htmlUrl: data.html_url, state: data.state };
}

// ── MCP Server Setup ─────────────────────────────────────────

const server = new Server(
  { name: "github-mcp-server", version: "2.0.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "get_repo_info",
      description: "Get GitHub repository metadata (fullName, defaultBranch, htmlUrl)",
      inputSchema: {
        type: "object",
        properties: {
          owner: { type: "string", description: "Repository owner (defaults to env)" },
          repo:  { type: "string", description: "Repository name (defaults to env)" },
        },
      },
    },
    {
      name: "list_branches",
      description: "List all branches in the repository",
      inputSchema: {
        type: "object",
        properties: {
          owner: { type: "string" },
          repo:  { type: "string" },
        },
      },
    },
    {
      name: "create_branch",
      description: "Create a new branch from the latest commit of the base branch. Works even if repo only has README.md.",
      inputSchema: {
        type: "object",
        properties: {
          owner:      { type: "string" },
          repo:       { type: "string" },
          branchName: { type: "string", description: "New branch name, e.g. feature/ai-agent-1234" },
          fromBranch: { type: "string", description: "Base branch (auto-detects default if omitted)" },
        },
        required: ["branchName"],
      },
    },
    {
      name: "create_or_update_file",
      description: "Create or update a file on a specific branch. Content is plain text, base64-encoded automatically.",
      inputSchema: {
        type: "object",
        properties: {
          owner:   { type: "string" },
          repo:    { type: "string" },
          path:    { type: "string", description: "File path in the repo, e.g. src/index.js" },
          content: { type: "string", description: "File content (plain text)" },
          message: { type: "string", description: "Commit message" },
          branch:  { type: "string", description: "Target branch" },
        },
        required: ["path", "content", "message", "branch"],
      },
    },
    {
      name: "create_pull_request",
      description: "Create a pull request from head branch to base branch",
      inputSchema: {
        type: "object",
        properties: {
          owner: { type: "string" },
          repo:  { type: "string" },
          title: { type: "string", description: "PR title" },
          body:  { type: "string", description: "PR description" },
          head:  { type: "string", description: "Source branch" },
          base:  { type: "string", description: "Target branch (default: main)" },
        },
        required: ["title", "head"],
      },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    let result;
    switch (name) {
      case "get_repo_info":
        result = await getRepoInfo(args || {});
        break;
      case "list_branches":
        result = await listBranches(args || {});
        break;
      case "create_branch":
        result = await createBranch(args);
        break;
      case "create_or_update_file":
        result = await createOrUpdateFile(args);
        break;
      case "create_pull_request":
        result = await createPullRequest(args);
        break;
      default:
        throw new Error(`Unknown tool: ${name}`);
    }
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  } catch (error) {
    const msg = error.response?.data?.message || error.message;
    return { content: [{ type: "text", text: `Error: ${msg}` }], isError: true };
  }
});

// ── Start ────────────────────────────────────────────────────
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("GitHub MCP Server v2 running on stdio (octokit)");
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
