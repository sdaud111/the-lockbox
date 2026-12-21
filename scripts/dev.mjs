import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const isWindows = process.platform === "win32";
const running = new Set();
let stopping = false;

// Stops both dev commands, including the processes started by watch mode.
function stopServers(exitCode) {
  if (stopping) return;
  stopping = true;
  process.exitCode = exitCode;

  for (const child of running) {
    if (!child.pid) continue;

    if (isWindows) {
      const stop = spawn(
        "taskkill.exe",
        ["/pid", String(child.pid), "/t", "/f"],
        {
          stdio: "ignore",
          windowsHide: true,
        },
      );
      stop.once("error", () => child.kill());
      stop.once("exit", (code) => {
        if (
          code !== 0 &&
          child.exitCode === null &&
          child.signalCode === null
        ) {
          console.error(
            `[dev] Windows could not stop the full process tree for PID ${child.pid}.`,
          );
          child.kill();
        }
      });
      continue;
    }

    try {
      process.kill(-child.pid, "SIGTERM");
    } catch (error) {
      if (error.code !== "ESRCH") child.kill("SIGTERM");
    }
  }
}

process.on("SIGINT", () => stopServers(130));
process.on("SIGTERM", () => stopServers(143));

for (const name of ["backend", "client"]) {
  const cwd = fileURLToPath(new URL(`../${name}/`, import.meta.url));
  const child = spawn(process.execPath, ["--run", "dev"], {
    cwd,
    detached: !isWindows,
    stdio: "inherit",
  });
  running.add(child);

  child.once("error", (error) => {
    running.delete(child);
    console.error(`[dev] Could not start ${name}: ${error.message}`);
    stopServers(1);
  });

  child.once("exit", (code, signal) => {
    running.delete(child);
    if (stopping) return;
    console.error(
      `[dev] ${name} exited (${signal ?? code}). Stopping both servers.`,
    );
    stopServers(code || 1);
  });
}
