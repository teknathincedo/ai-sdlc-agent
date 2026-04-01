/**
 * Logger
 * 
 * Simple coloured console logger with phase/step tracking.
 */

const chalk = require("chalk");

const LEVELS = { debug: 0, info: 1, warn: 2, error: 3 };
const currentLevel = LEVELS[process.env.AGENT_LOG_LEVEL || "info"];

function ts() {
  return new Date().toISOString().slice(11, 19);
}

const logger = {
  debug: (...args) => currentLevel <= 0 && console.log(chalk.gray(`[${ts()}] DEBUG`), ...args),
  info:  (...args) => currentLevel <= 1 && console.log(chalk.blue(`[${ts()}] INFO `), ...args),
  warn:  (...args) => currentLevel <= 2 && console.log(chalk.yellow(`[${ts()}] WARN `), ...args),
  error: (...args) => currentLevel <= 3 && console.log(chalk.red(`[${ts()}] ERROR`), ...args),

  phase: (name) => console.log(chalk.cyan.bold(`\n${"═".repeat(60)}\n  PHASE: ${name}\n${"═".repeat(60)}`)),
  step:  (msg)  => console.log(chalk.green(`  ✔ ${msg}`)),
  bullet:(msg)  => console.log(chalk.white(`    • ${msg}`)),
  banner: (msg) => console.log(chalk.magenta.bold(`\n${"★".repeat(60)}\n  ${msg}\n${"★".repeat(60)}\n`)),
};

module.exports = { logger };
