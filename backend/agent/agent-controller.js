/**
 * AI Agent Controller
 * 
 * Orchestrates the full SDLC workflow and collects structured results
 * for both CLI and API (frontend) consumption.
 *
 * Emits logs via an EventEmitter so the API can stream them.
 */

const path = require("path");
const EventEmitter = require("events");
const { createClientsFromConfig } = require("../mcp-client/mcp-client");
const { JiraService } = require("../services/jira-service");
const { GitHubService } = require("../services/github-service");
const { LocalExecutionService } = require("../services/local-execution-service");
const { CodeGenerator } = require("../services/code-generator");
const { logger } = require("../utils/logger");

// ── SDLC Phase Definitions ──────────────────────────────────
const SDLC_PHASES = [
  {
    name: "Requirement Analysis",
    description: "Analyze and expand the business requirement into actionable specifications.",
    acceptance: "Business requirement is clearly documented with scope, goals, and success criteria.",
  },
  {
    name: "System Design",
    description: "Design the system architecture, technology stack, and component breakdown.",
    acceptance: "Architecture diagram, tech stack selection, and API contract are defined.",
  },
  {
    name: "Implementation",
    description: "Generate the project source code, configuration files, and documentation.",
    acceptance: "All source files are generated and committed to the repository.",
  },
  {
    name: "Testing",
    description: "Run project tests and validate the application works correctly.",
    acceptance: "All tests pass and the application starts without errors.",
  },
  {
    name: "Deployment",
    description: "Deploy the application locally and verify it is accessible.",
    acceptance: "Application is running locally and accessible via browser.",
  },
];

class AgentController extends EventEmitter {
  constructor() {
    super();
    this.mcpClients = {};
    this.jira = null;
    this.github = null;
    this.local = null;
    this.codeGen = new CodeGenerator();

    this.result = {
      jiraTickets: [],
      githubBranch: "",
      githubRepoUrl: "",
      logs: [],
      localProjectUrl: "",
    };

    this.parentTicket = null;
    this.subTickets = {};
    this.branchName = null;
    this.appProcess = null;
  }

  log(phase, message, level = "info") {
    const entry = { timestamp: new Date().toISOString(), phase, message, level };
    this.result.logs.push(entry);
    this.emit("log", entry);

    if (level === "error") logger.error(`[${phase}] ${message}`);
    else logger.info(`[${phase}] ${message}`);
  }

  async init() {
    logger.banner("AI SDLC Agent – Initializing");

    const configPath = path.resolve(__dirname, "../../mcp-config.json");
    this.mcpClients = createClientsFromConfig(configPath);

    this.log("init", "Connecting to Jira MCP server...");
    const jiraTools = await this.mcpClients.jira.connect();
    this.log("init", `Jira MCP connected – tools: ${jiraTools.map((t) => t.name).join(", ")}`);
    this.jira = new JiraService(this.mcpClients.jira);

    this.log("init", "Connecting to GitHub MCP server...");
    const ghTools = await this.mcpClients.github.connect();
    this.log("init", `GitHub MCP connected – tools: ${ghTools.map((t) => t.name).join(", ")}`);
    this.github = new GitHubService(this.mcpClients.github);

    const wsDir = path.resolve(__dirname, "../../", process.env.WORKSPACE_DIR || "./workspace");
    this.local = new LocalExecutionService(wsDir);
    this.local.ensureDir();
    this.log("init", `Local workspace: ${wsDir}`);

    try {
      const repoInfo = await this.github.getRepoInfo();
      this.result.githubRepoUrl = repoInfo.htmlUrl;
    } catch {
      this.result.githubRepoUrl = `https://github.com/${process.env.GITHUB_OWNER}/${process.env.GITHUB_REPO}`;
    }
  }

  async run(businessRequirement) {
    logger.banner(`Business Requirement:\n  "${businessRequirement}"`);

    const timestamp = Date.now();
    this.branchName = `feature/ai-agent-${timestamp}`;
    this.result.githubBranch = this.branchName;

    await this.phaseRequirementAnalysis(businessRequirement);
    await this.phaseSystemDesign(businessRequirement);
    await this.phaseImplementation(businessRequirement);
    await this.phaseTesting();
    const deployResult = await this.phaseDeployment();
    await this.finalUpdate(deployResult.url);

    this.result.localProjectUrl = deployResult.url;

    this.log("complete", "Workflow finished successfully");
    logger.banner(`WORKFLOW COMPLETE\n  Live: ${deployResult.url}\n  Branch: ${this.branchName}`);

    return this.result;
  }

  async phaseRequirementAnalysis(requirement) {
    logger.phase("1. Requirement Analysis");
    this.log("Requirement Analysis", "Creating parent Jira ticket...");

    this.parentTicket = await this.jira.createParentTicket({
      summary: `Build Project: ${requirement}`,
      description: `Auto-generated project from business requirement:\n\n"${requirement}"\n\nManaged by AI SDLC Agent.`,
      acceptanceCriteria: "All SDLC phases completed. Project generated, tested, pushed to GitHub, and running locally.",
    });

    this.result.jiraTickets.push({
      key: this.parentTicket.key,
      type: "parent",
      summary: `Build Project: ${requirement}`,
      url: `${process.env.JIRA_BASE_URL}/browse/${this.parentTicket.key}`,
    });
    this.log("Requirement Analysis", `Parent ticket created: ${this.parentTicket.key}`);

    this.log("Requirement Analysis", "Creating sub-task tickets...");
    for (const phase of SDLC_PHASES) {
      const ticket = await this.jira.createSubTask({
        parentKey: this.parentTicket.key,
        summary: phase.name,
        description: phase.description,
        acceptanceCriteria: phase.acceptance,
      });
      this.subTickets[phase.name] = ticket.key;
      this.result.jiraTickets.push({
        key: ticket.key,
        type: "subtask",
        summary: phase.name,
        url: `${process.env.JIRA_BASE_URL}/browse/${ticket.key}`,
        status: "To Do",
      });
      this.log("Requirement Analysis", `  ${ticket.key} – ${phase.name}`);
    }

    const key = this.subTickets["Requirement Analysis"];
    await this.jira.startPhase(key);
    this.updateTicketStatus(key, "In Progress");
    await this.jira.completePhase(key);
    this.updateTicketStatus(key, "Done");
    this.log("Requirement Analysis", "Phase complete");
  }

  async phaseSystemDesign() {
    logger.phase("2. System Design");
    const key = this.subTickets["System Design"];
    await this.jira.startPhase(key);
    this.updateTicketStatus(key, "In Progress");
    this.log("System Design", "Tech stack: Node.js + Express.js");
    this.log("System Design", `Branch: ${this.branchName}`);
    await this.jira.completePhase(key);
    this.updateTicketStatus(key, "Done");
    this.log("System Design", "Phase complete");
  }

  async phaseImplementation(requirement) {
    logger.phase("3. Implementation");
    const key = this.subTickets["Implementation"];
    await this.jira.startPhase(key);
    this.updateTicketStatus(key, "In Progress");

    this.log("Implementation", "Generating project files...");
    const files = this.codeGen.generate(requirement);
    for (const f of files) {
      this.local.writeFile(f.path, f.content);
      this.log("Implementation", `  Created: ${f.path}`);
    }

    this.log("Implementation", `Creating branch: ${this.branchName}`);
    await this.github.createBranch(this.branchName);
    this.log("Implementation", "Branch created on GitHub");

    this.log("Implementation", "Pushing files to GitHub...");
    await this.github.pushFiles(files, this.branchName);
    this.log("Implementation", "All files pushed to GitHub");

    await this.jira.completePhase(key);
    this.updateTicketStatus(key, "Done");
    this.log("Implementation", "Phase complete");

    return files;
  }

  async phaseTesting() {
    logger.phase("4. Testing");
    const key = this.subTickets["Testing"];
    await this.jira.startPhase(key);
    this.updateTicketStatus(key, "In Progress");

    this.log("Testing", "Installing dependencies...");
    this.local.npmInstall();
    this.log("Testing", "npm install succeeded");

    this.log("Testing", "Running tests...");
    const testOutput = this.local.run("npm test");
    this.log("Testing", `Tests: ${testOutput.trim()}`);

    await this.jira.completePhase(key);
    this.updateTicketStatus(key, "Done");
    this.log("Testing", "Phase complete");
  }

  async phaseDeployment() {
    logger.phase("5. Deployment");
    const key = this.subTickets["Deployment"];
    await this.jira.startPhase(key);
    this.updateTicketStatus(key, "In Progress");

    const port = process.env.LOCAL_DEV_PORT || 3000;
    this.log("Deployment", `Starting application on port ${port}...`);
    const app = await this.local.startApp("node index.js", port);
    this.appProcess = app.process;
    this.log("Deployment", `Application running at ${app.url}`);

    await this.jira.completePhase(key);
    this.updateTicketStatus(key, "Done");
    this.log("Deployment", "Phase complete");

    return { url: app.url, port: app.port };
  }

  async finalUpdate(url) {
    logger.phase("Final Jira Update");
    await this.jira.moveToDone(this.parentTicket.key);
    await this.jira.addComment(
      this.parentTicket.key,
      `Project successfully generated, pushed to GitHub, and running locally.\n\nLive URL: ${url}\nBranch: ${this.branchName}`
    );
    this.updateTicketStatus(this.parentTicket.key, "Done");
    this.log("Final Update", "Parent ticket marked Done");
  }

  updateTicketStatus(key, status) {
    const ticket = this.result.jiraTickets.find((t) => t.key === key);
    if (ticket) ticket.status = status;
  }

  async shutdown() {
    if (this.appProcess) {
      this.appProcess.kill();
      logger.info("Application process stopped");
    }
    for (const client of Object.values(this.mcpClients)) {
      await client.disconnect();
    }
    logger.info("MCP clients disconnected");
  }
}

module.exports = { AgentController, SDLC_PHASES };
