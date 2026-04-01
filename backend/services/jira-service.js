/**
 * Jira Service
 * 
 * High-level wrapper that uses the MCP client to perform
 * Jira operations needed by the agent controller.
 */

class JiraService {
  /**
   * @param {import('../mcp-client/mcp-client').MCPClient} mcpClient
   */
  constructor(mcpClient) {
    this.mcp = mcpClient;
  }

  /** Create a parent ticket (Story) and return its key. */
  async createParentTicket({ summary, description, acceptanceCriteria }) {
    return this.mcp.callTool("create_issue", {
      summary,
      description,
      issueType: "Story",
      acceptanceCriteria,
    });
  }

  /** Create a sub-task under a parent ticket. */
  async createSubTask({ parentKey, summary, description, acceptanceCriteria }) {
    // Different Jira projects use different sub-task type names
    const subtaskTypeNames = ["Sub-task", "Subtask", "Sub-Task"];
    let lastError;
    for (const issueType of subtaskTypeNames) {
      try {
        return await this.mcp.callTool("create_issue", {
          summary,
          description,
          issueType,
          parentKey,
          acceptanceCriteria,
        });
      } catch (err) {
        lastError = err;
        // If the error is about issue type, try next name
        if (err.message && err.message.includes("valid issue type")) continue;
        throw err;
      }
    }
    // If all sub-task names failed, create as a regular Task with parent
    try {
      return await this.mcp.callTool("create_issue", {
        summary,
        description,
        issueType: "Task",
        parentKey,
        acceptanceCriteria,
      });
    } catch {
      throw lastError;
    }
  }

  /** Move a ticket to "In Progress". */
  async moveToInProgress(issueKey) {
    return this.mcp.callTool("transition_issue", {
      issueKey,
      statusName: "In Progress",
    });
  }

  /** Move a ticket to "Done". */
  async moveToDone(issueKey) {
    return this.mcp.callTool("transition_issue", {
      issueKey,
      statusName: "Done",
    });
  }

  /** Add a comment to a ticket. */
  async addComment(issueKey, body) {
    return this.mcp.callTool("add_comment", { issueKey, body });
  }

  /** Mark phase as started. */
  async startPhase(issueKey) {
    await this.moveToInProgress(issueKey);
    await this.addComment(issueKey, "AI Agent started working on this phase.");
  }

  /** Mark phase as completed. */
  async completePhase(issueKey) {
    await this.moveToDone(issueKey);
    await this.addComment(issueKey, "Phase completed successfully by AI Agent.");
  }
}

module.exports = { JiraService };
