/**
 * Local Execution Service
 * 
 * Runs shell commands in the generated project directory,
 * e.g. npm install, node index.js.
 */

const { execSync, spawn } = require("child_process");
const path = require("path");
const fs = require("fs");

class LocalExecutionService {
  constructor(workspaceDir) {
    this.workspaceDir = path.resolve(workspaceDir);
  }

  /** Ensure the workspace directory exists. */
  ensureDir() {
    fs.mkdirSync(this.workspaceDir, { recursive: true });
  }

  /** Write a file into the workspace. */
  writeFile(relativePath, content) {
    const fullPath = path.join(this.workspaceDir, relativePath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, content, "utf-8");
    return fullPath;
  }

  /** Run a command synchronously and return stdout. */
  run(command) {
    return execSync(command, {
      cwd: this.workspaceDir,
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "pipe"],
      timeout: 120000,
    });
  }

  /** Install npm dependencies. */
  npmInstall() {
    return this.run("npm install");
  }

  /**
   * Start the app in the background and return { process, port }.
   * Resolves once the server is listening.
   */
  startApp(command = "node index.js", port = 3000) {
    return new Promise((resolve, reject) => {
      const [cmd, ...args] = command.split(" ");
      const child = spawn(cmd, args, {
        cwd: this.workspaceDir,
        stdio: ["pipe", "pipe", "pipe"],
        shell: true,
      });

      let started = false;

      const onData = (data) => {
        const text = data.toString();
        process.stdout.write(text);
        if (!started && text.toLowerCase().includes("listening")) {
          started = true;
          resolve({ process: child, port, url: `http://localhost:${port}` });
        }
      };

      child.stdout.on("data", onData);
      child.stderr.on("data", onData);

      child.on("error", reject);

      // Fallback: resolve after 5s even if we didn't see "listening"
      setTimeout(() => {
        if (!started) {
          started = true;
          resolve({ process: child, port, url: `http://localhost:${port}` });
        }
      }, 5000);
    });
  }
}

module.exports = { LocalExecutionService };
