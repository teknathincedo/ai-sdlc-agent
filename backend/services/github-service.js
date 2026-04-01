/**
 * GitHub Service
 * 
 * High-level wrapper that uses the MCP client to perform
 * GitHub operations needed by the agent controller.
 */

class GitHubService {
  /**
   * @param {import('../mcp-client/mcp-client').MCPClient} mcpClient
   */
  constructor(mcpClient) {
    this.mcp = mcpClient;
  }

  /** Get repository metadata. */
  async getRepoInfo() {
    return this.mcp.callTool("get_repo_info", {});
  }

  /** Create a feature branch. */
  async createBranch(branchName, fromBranch = "main") {
    return this.mcp.callTool("create_branch", { branchName, fromBranch });
  }

  /** Push a file to the repo (create or update). */
  async pushFile({ filePath, content, commitMessage, branch }) {
    return this.mcp.callTool("create_or_update_file", {
      path: filePath,
      content,
      message: commitMessage,
      branch,
    });
  }

  /** Push multiple files in sequence. */
  async pushFiles(files, branch) {
    const results = [];
    for (const file of files) {
      const result = await this.pushFile({
        filePath: file.path,
        content: file.content,
        commitMessage: file.commitMessage || `Add ${file.path}`,
        branch,
      });
      results.push(result);
    }
    return results;
  }

  /** Create a pull request. */
  async createPR({ title, body, head, base }) {
    return this.mcp.callTool("create_pull_request", {
      title,
      body,
      head,
      base: base || "main",
    });
  }
}

module.exports = { GitHubService };
