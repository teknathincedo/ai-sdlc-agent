/**
 * AI SDLC Agent – CLI Entry Point
 * 
 * Usage:
 *   node api/cli.js                          (interactive prompt)
 *   node api/cli.js "Your requirement here"  (direct input)
 */

const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const { AgentController } = require("../backend/agent/agent-controller");
const { logger } = require("../backend/utils/logger");
const inquirer = require("inquirer");

async function main() {
  let requirement = process.argv.slice(2).join(" ").trim();

  if (!requirement) {
    const answers = await inquirer.prompt([
      {
        type: "input",
        name: "requirement",
        message: "Enter your business requirement:",
        default: "Create a simple Node.js hello world web application.",
      },
    ]);
    requirement = answers.requirement;
  }

  const agent = new AgentController();

  process.on("SIGINT", async () => {
    logger.warn("Received SIGINT – shutting down...");
    await agent.shutdown();
    process.exit(0);
  });

  try {
    await agent.init();
    const result = await agent.run(requirement);

    console.log("\n");
    logger.banner("AGENT SUMMARY");
    logger.step(`Requirement : ${requirement}`);
    logger.step(`Live URL    : ${result.localProjectUrl}`);
    logger.step(`Branch      : ${result.githubBranch}`);
    logger.step("Press Ctrl+C to stop the server and exit.\n");

    await new Promise(() => {});
  } catch (err) {
    logger.error("Agent failed:", err.message);
    logger.debug(err.stack);
    await agent.shutdown();
    process.exit(1);
  }
}

main();
