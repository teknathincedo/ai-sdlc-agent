/**
 * MCP Client
 * 
 * Generic client that connects to MCP servers via stdio transport
 * and invokes tools by name. The agent controller uses this to
 * talk to Jira and GitHub MCP servers.
 */

const { Client } = require("@modelcontextprotocol/sdk/client/index.js");
const { StdioClientTransport } = require("@modelcontextprotocol/sdk/client/stdio.js");
const path = require("path");

class MCPClient {
  /**
   * @param {string} serverName   – human-readable label
   * @param {string} command      – executable (e.g. "node")
   * @param {string[]} args       – arguments to launch the server
   * @param {Record<string,string>} env – env vars forwarded to the server
   */
  constructor(serverName, command, args, env = {}) {
    this.serverName = serverName;
    this.command = command;
    this.args = args;
    this.env = { ...process.env, ...env };
    this.client = null;
    this.transport = null;
    this.tools = [];
  }

  /** Launch the server process and perform the MCP handshake. */
  async connect() {
    this.transport = new StdioClientTransport({
      command: this.command,
      args: this.args,
      env: this.env,
    });

    this.client = new Client(
      { name: `agent-client-${this.serverName}`, version: "1.0.0" },
      { capabilities: {} }
    );

    await this.client.connect(this.transport);

    // Cache available tools
    const { tools } = await this.client.listTools();
    this.tools = tools;
    return this.tools;
  }

  /** List tool names exposed by the connected server. */
  getToolNames() {
    return this.tools.map((t) => t.name);
  }

  /** Invoke a tool on the MCP server. */
  async callTool(toolName, args = {}) {
    if (!this.client) throw new Error(`MCP client "${this.serverName}" not connected`);
    const result = await this.client.callTool({ name: toolName, arguments: args });
    // Parse the first text content block
    const textBlock = result.content.find((c) => c.type === "text");
    if (!textBlock) return result;

    const text = textBlock.text;
    // Propagate server-side errors
    if (result.isError || (typeof text === "string" && text.startsWith("Error:"))) {
      throw new Error(text);
    }
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }

  /** Cleanly shut down the server. */
  async disconnect() {
    if (this.client) {
      await this.client.close();
      this.client = null;
    }
  }
}

/**
 * Create MCP clients from the mcp-config.json file,
 * resolving env variable placeholders from process.env.
 */
function createClientsFromConfig(configPath) {
  const fs = require("fs");
  const config = JSON.parse(fs.readFileSync(configPath, "utf-8"));
  const clients = {};

  for (const [name, def] of Object.entries(config.mcpServers)) {
    // Resolve env vars: "${VAR}" → process.env.VAR
    const resolvedEnv = {};
    if (def.env) {
      for (const [k, v] of Object.entries(def.env)) {
        const match = typeof v === "string" && v.match(/^\$\{(.+)\}$/);
        resolvedEnv[k] = match ? process.env[match[1]] || "" : v;
      }
    }

    // Make server paths relative to project root
    const resolvedArgs = def.args.map((a) =>
      a.endsWith(".js") ? path.resolve(path.dirname(configPath), a) : a
    );

    clients[name] = new MCPClient(name, def.command, resolvedArgs, resolvedEnv);
  }

  return clients;
}

module.exports = { MCPClient, createClientsFromConfig };
