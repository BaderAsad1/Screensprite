"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.logger = void 0;
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const electron_1 = require("electron");
let logStream = null;
function getStream() {
    if (logStream)
        return logStream;
    const dir = electron_1.app.getPath("logs");
    node_fs_1.default.mkdirSync(dir, { recursive: true });
    logStream = node_fs_1.default.createWriteStream(node_path_1.default.join(dir, "spritesidekick.log"), { flags: "a" });
    return logStream;
}
function write(level, msg, ...rest) {
    const line = `[${new Date().toISOString()}] ${level} ${msg} ${rest.map((r) => safeStringify(r)).join(" ")}\n`;
    process.stdout.write(line);
    try {
        getStream().write(line);
    }
    catch { /* ignore */ }
}
function safeStringify(v) {
    if (v instanceof Error)
        return v.stack ?? v.message;
    try {
        return typeof v === "string" ? v : JSON.stringify(v);
    }
    catch {
        return String(v);
    }
}
exports.logger = {
    info: (msg, ...rest) => write("INFO", msg, ...rest),
    warn: (msg, ...rest) => write("WARN", msg, ...rest),
    error: (msg, ...rest) => write("ERROR", msg, ...rest),
    debug: (msg, ...rest) => write("DEBUG", msg, ...rest),
};
//# sourceMappingURL=logger.js.map