// SKY-140a: compare a real D1 schema with worker/migrations, offline. It reads one local file only.
// The file is the output of this read-only query (docs/CLOUDFLARE.md):
//   wrangler d1 execute skywardx-licenses --remote --json --command "SELECT type,name,sql FROM sqlite_master" > d1-schema.json
// Usage: node tools/check_d1_schema.mjs d1-schema.json [--all]   (--all = after every migration, not only the baseline)
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const MIGRATIONS = new URL("../worker/migrations/", import.meta.url);
const internal = name => /^(sqlite_|_cf_|d1_)/.test(name);

function describe(db) {
  const out = new Map();
  const rows = db.prepare("SELECT type, name, sql FROM sqlite_master WHERE type IN ('table','index')").all();
  for (const { type, name, sql } of rows) {
    if (internal(name)) continue;
    // Tables: columns and foreign keys. Indexes: their text. CHECK constraints live in the table text,
    // so it is compared too, with comments and spacing removed.
    const text = String(sql || "").replace(/--[^\n]*/g, "").replace(/\s+/g, "").replace(/IFNOTEXISTS/gi, "").replace(/"/g, "");
    const columns = type === "table"
      ? JSON.stringify(db.prepare(`SELECT name, type, "notnull", dflt_value, pk FROM pragma_table_info(?)`).all(name))
      : "";
    out.set(`${type} ${name}`, { columns, text });
  }
  return out;
}

export function expectedSchema(all = false) {
  const db = new DatabaseSync(":memory:");
  const files = readdirSync(MIGRATIONS).filter(f => f.endsWith(".sql")).sort();
  for (const file of all ? files : files.slice(0, 1)) db.exec(readFileSync(new URL(file, MIGRATIONS), "utf8"));
  return describe(db);
}

export function compare(rows, all = false) {
  const db = new DatabaseSync(":memory:");
  const own = rows.filter(r => r.sql && !internal(r.name));
  for (const r of [...own.filter(r => r.type === "table"), ...own.filter(r => r.type === "index")]) db.exec(r.sql);
  const actual = describe(db), expected = expectedSchema(all), problems = [], notes = [];
  for (const [key, want] of expected) {
    const got = actual.get(key);
    if (!got) problems.push(`MISSING   ${key}`);
    else if (got.columns !== want.columns) problems.push(`COLUMNS   ${key} differ`);
    else if (got.text !== want.text) problems.push(`TEXT      ${key} differs (constraints or index definition)`);
  }
  for (const key of actual.keys()) if (!expected.has(key)) notes.push(`EXTRA     ${key}`);
  return { problems, notes, checked: expected.size };
}

export function rowsFrom(json) {
  const rows = Array.isArray(json) ? (json[0]?.results ?? json) : json?.results;
  if (!Array.isArray(rows) || !rows.every(r => typeof r?.name === "string")) throw Error("Not the JSON of the sqlite_master query");
  return rows;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const file = process.argv[2];
  if (!file) {
    console.error("usage: node tools/check_d1_schema.mjs <sqlite_master.json> [--all]");
    process.exit(2);
  }
  const raw = readFileSync(file);
  // Windows PowerShell 5 writes redirected output as UTF-16.
  const text = raw[0] === 0xff && raw[1] === 0xfe ? raw.toString("utf16le") : raw.toString("utf8");
  const result = compare(rowsFrom(JSON.parse(text.replace(/^\uFEFF/, ""))), process.argv.includes("--all"));
  for (const line of [...result.problems, ...result.notes]) console.log(line);
  console.log(result.problems.length ? `DIFFERENT: ${result.problems.length} problem(s). Do not migrate.` : `OK: ${result.checked} tables and indexes match`);
  process.exit(result.problems.length ? 1 : 0);
}
