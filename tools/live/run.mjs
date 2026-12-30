// SKY-235: renews assets/live/*.json. Each source is a module next to this file, tools/live/<name>.mjs, that exports
//   build({ getJson, getText, now })  -> the new data (without v, kind, made)
//   check(data, old)                  -> throws when the data looks wrong; `old` is the file as it stands, or null
// build() is also given `old` (the file as it stands, or null) and `problem(text)`: a source that keeps its old part
// while the rest is renewed reports it there, so that the run ends with an error after the file is written.
// A file is written only when its check passes and its content has changed; otherwise the old one stays and the run
// ends with an error at the end, after the other files have had their turn.
// Run: node tools/live/run.mjs [name ...]   (no names: all)
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url)), OUT = join(here, "../../assets/live");
export const NAMES = ["small-worlds", "exoplanets", "daily"];
const AGENT = { "User-Agent": "sky-data-updater" };

async function ask(url, tries = 3) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url, { headers: AGENT, signal: AbortSignal.timeout(120000) });
      if (!res.ok) throw Error(res.status + " from " + new URL(url).host);
      return await res.text();
    } catch (e) {
      if (i >= tries) throw e;
      await new Promise((r) => setTimeout(r, 5000 * i));
    }
  }
}
export const net = { getText: (u, tries) => ask(u, tries), getJson: async (u) => JSON.parse(await ask(u)) };

const body = (d) => { const { made, ...rest } = d; return JSON.stringify(rest); };
/* Builds, checks and writes one file. Returns "same" or "written". */
export async function renew(name, source, { tools = net, now = new Date(), dir = OUT, problem = () => {} } = {}) {
  const file = join(dir, name + ".json");
  const old = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
  const data = { v: 1, kind: name, made: now.toISOString(), ...(await source.build({ ...tools, now, old, problem })) };
  source.check(data, old);
  if (old && body(old) === body(data)) return "same";
  mkdirSync(dir, { recursive: true });
  writeFileSync(file, JSON.stringify(data) + "\n");
  return "written";
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const wanted = process.argv.slice(2), names = wanted.length ? wanted : NAMES;
  for (const name of names) {
    const problem = (text) => { console.error(name + ": " + text); process.exitCode = 1; };
    try {
      if (!NAMES.includes(name)) throw Error("unknown name");
      console.log(name + ": " + await renew(name, await import("./" + name + ".mjs"), { problem }));
    } catch (e) {
      console.error(name + ": kept the old file, " + e.message);
      process.exitCode = 1;
    }
  }
}
