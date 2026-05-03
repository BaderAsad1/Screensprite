import fs from "node:fs";
import path from "node:path";
import { app } from "electron";

let logStream: fs.WriteStream | null = null;
function getStream(): fs.WriteStream {
  if (logStream) return logStream;
  const dir = app.getPath("logs");
  fs.mkdirSync(dir, { recursive: true });
  logStream = fs.createWriteStream(path.join(dir, "spritesidekick.log"), { flags: "a" });
  return logStream;
}

function write(level: string, msg: string, ...rest: unknown[]) {
  const line = `[${new Date().toISOString()}] ${level} ${msg} ${rest.map((r) => safeStringify(r)).join(" ")}\n`;
  process.stdout.write(line);
  try { getStream().write(line); } catch { /* ignore */ }
}

function safeStringify(v: unknown): string {
  if (v instanceof Error) return v.stack ?? v.message;
  try { return typeof v === "string" ? v : JSON.stringify(v); } catch { return String(v); }
}

export const logger = {
  info: (msg: string, ...rest: unknown[]) => write("INFO", msg, ...rest),
  warn: (msg: string, ...rest: unknown[]) => write("WARN", msg, ...rest),
  error: (msg: string, ...rest: unknown[]) => write("ERROR", msg, ...rest),
  debug: (msg: string, ...rest: unknown[]) => write("DEBUG", msg, ...rest),
};
