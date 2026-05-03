import { spawn } from "node:child_process";
import { createServer } from "vite";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function main() {
  const server = await createServer({
    root: path.resolve(__dirname, ".."),
    server: { port: 5173, strictPort: true },
  });
  await server.listen();
  const url = `http://localhost:${server.config.server.port}`;
  // eslint-disable-next-line no-console
  console.log(`[dev:electron] Vite at ${url}`);

  // Build electron main + preload via tsc
  const tsc = spawn("npx", ["tsc", "-p", "electron/tsconfig.json"], { stdio: "inherit", shell: true });
  await new Promise((resolve, reject) => {
    tsc.on("exit", (code) => (code === 0 ? resolve(null) : reject(new Error(`tsc failed: ${code}`))));
  });
  // tsc emits .js, but the parent package.json is type:module — mark dist-electron as CJS.
  const fs = await import("node:fs");
  fs.writeFileSync(path.resolve(__dirname, "..", "dist-electron", "package.json"), JSON.stringify({ type: "commonjs" }));

  const electron = spawn("npx", ["electron", "."], {
    stdio: "inherit",
    shell: true,
    env: { ...process.env, VITE_DEV_SERVER_URL: url },
  });
  electron.on("exit", () => {
    void server.close();
    process.exit(0);
  });
}

main().catch((e) => {
  // eslint-disable-next-line no-console
  console.error(e);
  process.exit(1);
});
