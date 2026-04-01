/**
 * API Server – Express HTTP entry point
 * 
 * POST /api/run-agent  – triggers the SDLC workflow (SSE stream)
 * GET  /api/status     – returns the current result / last run
 * POST /api/stop-agent – stops the running agent
 * 
 * Serves the React frontend in production from frontend/dist
 */

const express = require("express");
const cors = require("cors");
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const { AgentController } = require("../backend/agent/agent-controller");

const app = express();
app.use(cors());
app.use(express.json());

// ── State ────────────────────────────────────────────────────
let currentRun = null;
let lastResult = null;

// ── API Routes ───────────────────────────────────────────────

app.post("/api/run-agent", async (req, res) => {
  const { requirement } = req.body;
  if (!requirement || typeof requirement !== "string" || requirement.trim().length === 0) {
    return res.status(400).json({ error: "requirement is required" });
  }

  if (currentRun && currentRun.status === "running") {
    return res.status(409).json({ error: "An agent run is already in progress" });
  }

  // Server-Sent Events
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  const agent = new AgentController();
  currentRun = { agent, status: "running", result: null };

  agent.on("log", (entry) => {
    res.write(`data: ${JSON.stringify({ type: "log", data: entry })}\n\n`);
  });

  try {
    await agent.init();
    const result = await agent.run(requirement.trim());
    currentRun.status = "completed";
    currentRun.result = result;
    lastResult = result;

    res.write(`data: ${JSON.stringify({ type: "result", data: result })}\n\n`);
  } catch (err) {
    currentRun.status = "failed";
    const errorResult = {
      ...agent.result,
      error: err.message,
    };
    currentRun.result = errorResult;
    lastResult = errorResult;

    res.write(`data: ${JSON.stringify({ type: "error", data: { message: err.message, partialResult: errorResult } })}\n\n`);
  }

  res.write(`data: ${JSON.stringify({ type: "done" })}\n\n`);
  res.end();
});

app.get("/api/status", (req, res) => {
  res.json({
    status: currentRun?.status || "idle",
    result: lastResult,
  });
});

app.post("/api/stop-agent", async (req, res) => {
  if (currentRun?.agent) {
    await currentRun.agent.shutdown();
    currentRun.status = "stopped";
  }
  res.json({ status: "stopped" });
});

// ── Serve React frontend (production) ────────────────────────
const frontendDist = path.join(__dirname, "../frontend/dist");
app.use(express.static(frontendDist));
app.get("*", (req, res) => {
  if (!req.path.startsWith("/api")) {
    res.sendFile(path.join(frontendDist, "index.html"));
  }
});

// ── Start ────────────────────────────────────────────────────
const PORT = process.env.API_PORT || 4000;
app.listen(PORT, () => {
  console.log(`\nAI SDLC Agent API server running on http://localhost:${PORT}`);
  console.log(`Frontend: http://localhost:5173 (dev) or http://localhost:${PORT} (production)\n`);
});
