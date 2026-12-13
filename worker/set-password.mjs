// Run interactively from worker/. Never pass a password on the command line.
import { mkdtempSync, writeFileSync, unlinkSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { passwordVerifier } from "./src/founder.js";

const target = process.argv[2];
if (!["--local", "--remote"].includes(target)) throw Error("Choose --local or --remote.");
if (!process.stdin.isTTY || !process.stdout.isTTY) throw Error("Run in a private terminal.");
const terminal = createInterface({
  input: process.stdin, terminal: true, historySize: 0,
  output: new Writable({ write(_chunk, _encoding, done) { done(); } }),
});
terminal.on("SIGINT", () => { terminal.close(); process.exit(130); });
async function hidden(prompt) {
  process.stdout.write(prompt);
  const value = await terminal.question("");
  process.stdout.write("\n");
  return value;
}
let verifier;
try {
  const password = await hidden("New, unique Founder password (16–256 characters): ");
  if (password.length < 16 || password.length > 256 || password !== await hidden("Confirm password: ")) {
    throw Error("Invalid length or passwords do not match.");
  }
  verifier = await passwordVerifier(password);
} finally {
  terminal.close();
}
if (target === "--local") {
  // Keep test secrets out of both the web root and command-line arguments.
  const dir = mkdtempSync(join(tmpdir(), "skyward-"));
  const file = join(dir, "session.env");
  writeFileSync(file, `JWT_SECRET=${randomBytes(32).toString("hex")}\nFOUNDER_PASSWORD_HASH=${verifier}\n`, { mode: 0o600 });
  try {
    const run = spawn("wrangler", ["dev", "--local", "--ip", "127.0.0.1", "--port", "8787",
      "--var", "ALLOWED_ORIGIN:http://127.0.0.1:3000", "--env-file", file], { stdio: "inherit" });
    for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => run.kill(signal));
    process.exitCode = await new Promise((resolve, reject) => {
      run.once("error", reject);
      run.once("exit", code => resolve(code ?? 1));
    });
  } finally {
    unlinkSync(file);
    rmdirSync(dir);
  }
} else {
  const result = spawnSync("wrangler", ["secret", "put", "FOUNDER_PASSWORD_HASH"], {
    input: verifier, stdio: ["pipe", "inherit", "inherit"],
  });
  if (result.status !== 0) throw Error("Could not save the password verifier. Check Wrangler and authentication.");
}
