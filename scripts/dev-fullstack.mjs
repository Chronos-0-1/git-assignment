import { spawn } from "node:child_process";
import { createServer } from "node:net";

const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
const childProcesses = [];
let shuttingDown = false;
const BACKEND_HEALTH_URL = "http://localhost:3201/api/health";
const BACKEND_READY_TIMEOUT_MS = 90_000;
const BACKEND_READY_POLL_INTERVAL_MS = 600;
const FRONTEND_PORT = 3200;
const BACKEND_PORT = 3201;
let shouldStartBackend = true;

function run(name, args) {
  const child = spawn(npmCommand, args, {
    stdio: "inherit",
    env: process.env,
  });

  childProcesses.push(child);

  child.on("exit", (code, signal) => {
    if (shuttingDown) return;
    if (signal) {
      console.error(`[dev] ${name} stopped by signal: ${signal}`);
      shutdown(1);
      return;
    }
    if (code && code !== 0) {
      console.error(`[dev] ${name} exited with code ${code}`);
      shutdown(code);
      return;
    }
    console.error(`[dev] ${name} exited unexpectedly`);
    shutdown(0);
  });

  child.on("error", (error) => {
    if (shuttingDown) return;
    console.error(`[dev] Failed to start ${name}: ${error.message}`);
    shutdown(1);
  });
}

function isPortInUse(port) {
  return new Promise((resolve) => {
    const tester = createServer()
      .once("error", (error) => {
        if (error && "code" in error && error.code === "EADDRINUSE") {
          resolve(true);
          return;
        }
        resolve(false);
      })
      .once("listening", () => {
        tester.close(() => resolve(false));
      });

    tester.listen(port);
  });
}

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;

  for (const child of childProcesses) {
    if (!child.killed) {
      child.kill("SIGTERM");
    }
  }

  setTimeout(() => {
    for (const child of childProcesses) {
      if (!child.killed) {
        child.kill("SIGKILL");
      }
    }
    process.exit(exitCode);
  }, 1500).unref();
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

const [backendPortBusy, frontendPortBusy] = await Promise.all([
  isPortInUse(BACKEND_PORT),
  isPortInUse(FRONTEND_PORT),
]);

if (frontendPortBusy) {
  console.error(`[dev] Port ${FRONTEND_PORT} is already in use. Stop existing frontend process first.`);
  process.exit(1);
}

if (backendPortBusy) {
  shouldStartBackend = false;
  console.log(`[dev] Port ${BACKEND_PORT} is already in use. Reusing existing backend process.`);
} else {
  run("backend", ["run", "dev:backend"]);
}

function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function waitForBackendReady() {
  const startedAt = Date.now();

  while (!shuttingDown && Date.now() - startedAt < BACKEND_READY_TIMEOUT_MS) {
    try {
      const response = await fetch(BACKEND_HEALTH_URL, {
        method: "GET",
      });
      if (!response.ok) {
        await sleep(BACKEND_READY_POLL_INTERVAL_MS);
        continue;
      }

      const contentType = response.headers.get("content-type") ?? "";
      if (!contentType.toLowerCase().includes("application/json")) {
        await sleep(BACKEND_READY_POLL_INTERVAL_MS);
        continue;
      }

      const payload = await response.json().catch(() => null);
      if (payload?.data?.ok === true && payload?.data?.checks?.db === "up") {
        return true;
      }
    } catch {
      // Backend is still booting.
    }
    await sleep(BACKEND_READY_POLL_INTERVAL_MS);
  }

  return false;
}

const backendReady = await waitForBackendReady();
if (!backendReady) {
  console.error("[dev] Backend did not become ready in time.");
  shutdown(1);
} else {
  console.log(`[dev] Backend ready: http://localhost:${BACKEND_PORT}`);
  console.log(`[dev] Frontend starting on: http://localhost:${FRONTEND_PORT}`);
  run("frontend", ["run", "dev:frontend", "--", "--port", String(FRONTEND_PORT), "--strictPort"]);
}
