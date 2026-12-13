/* ==========================================================================
   SkywardX — Automated Zero-Dependency Cloudflare D1 + Worker Deployer
   Follows official Cloudflare Workers & Wrangler REST API conventions:
   - Auto-resolves Cloudflare Account ID
   - Finds or creates D1 database ("skywardx-licenses")
   - Applies worker/schema.sql statements safely
   - Uploads all ES modules in worker/src/ with D1 binding + Observability + keep_bindings
   - Auto-generates & stores JWT_SECRET if absent + updates any provided secrets
   - Enables *.workers.dev subdomain and returns live endpoint URL
   ========================================================================== */

import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_API_BASE = "https://api.cloudflare.com/client/v4";

export const OPTIONAL_SECRETS = [
  "GOOGLE_WEB_CLIENT_SECRET",
  "FOUNDER_GOOGLE_SUB",
  "REVENUECAT_WEBHOOK_AUTH",
  "REVENUECAT_SECRET_API_KEY",
];

function stripTomlComment(line) {
  let inQuote = false;
  let quoteChar = "";
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuote) {
      if (ch === "\\" && quoteChar === '"') {
        i++;
      } else if (ch === quoteChar) {
        inQuote = false;
      }
    } else if (ch === '"' || ch === "'") {
      inQuote = true;
      quoteChar = ch;
    } else if (ch === "#") {
      return line.slice(0, i);
    }
  }
  return line;
}

function parseScalar(raw) {
  const s = raw.trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1);
  }
  if (s === "true") return true;
  if (s === "false") return false;
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  return s;
}

export function parseWranglerToml(tomlText) {
  const result = {
    name: "skywardx-api",
    main: "src/index.js",
    compatibilityDate: "2026-10-01",
    vars: {},
    d1: { binding: "DB", databaseName: "skywardx-licenses", databaseId: "" },
    observability: { enabled: false, logs: { enabled: false }, traces: { enabled: false } },
  };

  let section = "";
  for (const rawLine of String(tomlText || "").split(/\r?\n/)) {
    const line = stripTomlComment(rawLine).trim();
    if (!line) continue;

    const arrMatch = line.match(/^\[\[(.+)\]\]$/);
    if (arrMatch) {
      section = arrMatch[1].trim();
      continue;
    }
    const secMatch = line.match(/^\[(.+)\]$/);
    if (secMatch) {
      section = secMatch[1].trim();
      continue;
    }

    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = parseScalar(line.slice(eqIdx + 1));

    if (!section) {
      if (key === "name") result.name = String(val);
      else if (key === "main") result.main = String(val);
      else if (key === "compatibility_date") result.compatibilityDate = String(val);
    } else if (section === "vars") {
      result.vars[key] = String(val);
    } else if (section === "d1_databases") {
      if (key === "binding") result.d1.binding = String(val);
      else if (key === "database_name") result.d1.databaseName = String(val);
      else if (key === "database_id") result.d1.databaseId = String(val);
    } else if (section === "observability") {
      result.observability[key] = val;
    } else if (section === "observability.logs") {
      result.observability.logs[key] = val;
    } else if (section === "observability.traces") {
      result.observability.traces[key] = val;
    }
  }
  return result;
}

export function updateWranglerTomlValues(tomlText, updates) {
  let out = String(tomlText || "");
  for (const [key, value] of Object.entries(updates || {})) {
    if (value === undefined || value === null) continue;
    const safeVal = JSON.stringify(String(value));
    const re = new RegExp(`^(${key}\\s*=\\s*)(?:"[^"]*"|'[^']*')`, "m");
    if (re.test(out)) {
      out = out.replace(re, `$1${safeVal}`);
    }
  }
  return out;
}

export function splitSqlStatements(sqlText) {
  const statements = [];
  let cur = "";
  let i = 0;
  let inSingle = false;
  let inDouble = false;
  const src = String(sqlText || "");

  while (i < src.length) {
    const ch = src[i];
    const next = src[i + 1];

    if (!inSingle && !inDouble && ch === "-" && next === "-") {
      while (i < src.length && src[i] !== "\n") i++;
      continue;
    }
    if (!inDouble && ch === "'") {
      cur += ch;
      if (inSingle && next === "'") {
        cur += next;
        i += 2;
        continue;
      }
      inSingle = !inSingle;
      i++;
      continue;
    }
    if (!inSingle && ch === '"') {
      cur += ch;
      inDouble = !inDouble;
      i++;
      continue;
    }
    if (!inSingle && !inDouble && ch === ";") {
      const trimmed = cur.trim();
      if (trimmed) statements.push(trimmed);
      cur = "";
      i++;
      continue;
    }
    cur += ch;
    i++;
  }
  const tail = cur.trim();
  if (tail) statements.push(tail);
  return statements;
}

async function cfRequest(fetchFn, apiBase, token, subpath, init = {}) {
  const headers = new Headers(init.headers || {});
  headers.set("Authorization", `Bearer ${token}`);
  const res = await fetchFn(`${apiBase}${subpath}`, { ...init, headers });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch (_) {}

  if (!res.ok || (json && json.success === false)) {
    const errList = (json && Array.isArray(json.errors) ? json.errors : [])
      .map((e) => `${e.code || res.status}: ${e.message || "error"}`)
      .join("; ");
    const msg = errList || `Cloudflare API HTTP ${res.status} at ${subpath}`;
    const err = new Error(msg);
    err.status = res.status;
    err.cfErrors = json?.errors || [];
    throw err;
  }
  return json?.result;
}

export async function deployToCloudflare(opts = {}) {
  const fetchFn = opts.fetch || globalThis.fetch;
  const apiBase = String(opts.apiBase || DEFAULT_API_BASE).replace(/\/+$/, "");
  const token = String(opts.apiToken || process.env.CLOUDFLARE_API_TOKEN || "").trim();
  if (!token) {
    throw new Error("CLOUDFLARE_API_TOKEN is required");
  }

  const workerDir = opts.workerDir || path.dirname(fileURLToPath(import.meta.url));
  const tomlPath = path.join(workerDir, "wrangler.toml");
  const schemaPath = path.join(workerDir, "schema.sql");
  const srcDir = path.join(workerDir, "src");

  let tomlRaw = readFileSync(tomlPath, "utf8");
  const toml = parseWranglerToml(tomlRaw);

  // Allow non-secret var overrides from options or env
  const varUpdates = {};
  const webClientId = opts.googleWebClientId ?? process.env.SKYWARD_GOOGLE_WEB_CLIENT_ID;
  const androidClientId = opts.googleAndroidClientId ?? process.env.SKYWARD_GOOGLE_ANDROID_CLIENT_ID;
  const allowedOrigin = opts.allowedOrigin ?? process.env.SKYWARD_ALLOWED_ORIGIN;
  if (webClientId) { toml.vars.GOOGLE_WEB_CLIENT_ID = String(webClientId).trim(); varUpdates.GOOGLE_WEB_CLIENT_ID = toml.vars.GOOGLE_WEB_CLIENT_ID; }
  if (androidClientId) { toml.vars.GOOGLE_ANDROID_CLIENT_ID = String(androidClientId).trim(); varUpdates.GOOGLE_ANDROID_CLIENT_ID = toml.vars.GOOGLE_ANDROID_CLIENT_ID; }
  if (allowedOrigin) { toml.vars.ALLOWED_ORIGIN = String(allowedOrigin).trim(); varUpdates.ALLOWED_ORIGIN = toml.vars.ALLOWED_ORIGIN; }

  // 1. Resolve Cloudflare Account ID
  let accountId = String(opts.accountId || process.env.CLOUDFLARE_ACCOUNT_ID || "").trim();
  if (!accountId) {
    const accounts = await cfRequest(fetchFn, apiBase, token, "/accounts?per_page=20");
    if (!Array.isArray(accounts) || accounts.length === 0) {
      throw new Error("No Cloudflare accounts accessible for this API token");
    }
    accountId = accounts[0].id;
  }

  // 2. Find or Create D1 Database
  const dbName = toml.d1.databaseName || "skywardx-licenses";
  const dbs = await cfRequest(fetchFn, apiBase, token, `/accounts/${accountId}/d1/database?name=${encodeURIComponent(dbName)}`);
  let db = Array.isArray(dbs) ? dbs.find((item) => item.name === dbName) : null;
  let dbCreated = false;
  if (!db) {
    db = await cfRequest(fetchFn, apiBase, token, `/accounts/${accountId}/d1/database`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: dbName }),
    });
    dbCreated = true;
  }
  const databaseId = db.uuid || db.id;
  if (!databaseId) throw new Error("Failed to obtain D1 database UUID");

  // 3. Persist real D1 ID & updated non-secret vars into wrangler.toml
  if (opts.writeToml !== false) {
    const nextToml = updateWranglerTomlValues(tomlRaw, { database_id: databaseId, ...varUpdates });
    if (nextToml !== tomlRaw) {
      writeFileSync(tomlPath, nextToml, "utf8");
      tomlRaw = nextToml;
    }
  }

  // 4. Apply worker/schema.sql idempotently
  const sqlStmts = splitSqlStatements(readFileSync(schemaPath, "utf8"));
  for (const sql of sqlStmts) {
    await cfRequest(fetchFn, apiBase, token, `/accounts/${accountId}/d1/database/${databaseId}/query`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sql }),
    });
  }

  // 5. Upload ES Module Worker bundle + D1 binding + vars + observability (keep existing secrets)
  const mainModule = path.basename(toml.main || "src/index.js");
  const bindings = [
    { type: "d1", name: toml.d1.binding || "DB", id: databaseId },
    ...Object.entries(toml.vars).map(([name, text]) => ({ type: "plain_text", name, text })),
  ];
  const metadata = {
    main_module: mainModule,
    compatibility_date: toml.compatibilityDate || "2026-10-01",
    bindings,
    keep_bindings: ["secret_text"],
  };
  if (toml.observability?.enabled) {
    metadata.observability = {
      enabled: true,
      logs: {
        enabled: Boolean(toml.observability.logs?.enabled),
        head_sampling_rate: Number(toml.observability.logs?.head_sampling_rate ?? 1),
      },
      traces: {
        enabled: Boolean(toml.observability.traces?.enabled),
        head_sampling_rate: Number(toml.observability.traces?.head_sampling_rate ?? 0.05),
      },
    };
  }

  const form = new FormData();
  form.append("metadata", new Blob([JSON.stringify(metadata)], { type: "application/json" }), "metadata");
  const jsFiles = readdirSync(srcDir).filter((f) => f.endsWith(".js")).sort();
  if (!jsFiles.includes(mainModule)) {
    throw new Error(`Main module ${mainModule} not found in ${srcDir}`);
  }
  for (const fname of jsFiles) {
    const code = readFileSync(path.join(srcDir, fname), "utf8");
    form.append(fname, new Blob([code], { type: "application/javascript+module" }), fname);
  }

  const workerName = toml.name || "skywardx-api";
  await cfRequest(fetchFn, apiBase, token, `/accounts/${accountId}/workers/scripts/${encodeURIComponent(workerName)}`, {
    method: "PUT",
    body: form,
  });

  // 6. Inspect secrets, auto-provision JWT_SECRET if absent, and set provided optional secrets
  const existing = await cfRequest(fetchFn, apiBase, token, `/accounts/${accountId}/workers/scripts/${encodeURIComponent(workerName)}/secrets`);
  const existingNames = new Set(Array.isArray(existing) ? existing.map((s) => s.name) : []);
  const secretsUpdated = [];

  const putSecret = async (name, value) => {
    await cfRequest(fetchFn, apiBase, token, `/accounts/${accountId}/workers/scripts/${encodeURIComponent(workerName)}/secrets`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, text: value, type: "secret_text" }),
    });
    secretsUpdated.push(name);
  };

  const explicitJwt = String(opts.jwtSecret || process.env.JWT_SECRET || "").trim();
  if (explicitJwt) {
    await putSecret("JWT_SECRET", explicitJwt);
  } else if (!existingNames.has("JWT_SECRET")) {
    await putSecret("JWT_SECRET", randomBytes(32).toString("hex"));
  }

  for (const name of OPTIONAL_SECRETS) {
    const val = String((opts.secrets && opts.secrets[name]) || process.env[name] || "").trim();
    if (val) await putSecret(name, val);
  }

  // 7. Enable *.workers.dev route
  let workerUrl = null;
  let needsWorkersSubdomain = false;
  try {
    const subInfo = await cfRequest(fetchFn, apiBase, token, `/accounts/${accountId}/workers/subdomain`);
    if (subInfo && subInfo.subdomain) {
      await cfRequest(fetchFn, apiBase, token, `/accounts/${accountId}/workers/scripts/${encodeURIComponent(workerName)}/subdomain`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: true }),
      });
      workerUrl = `https://${workerName}.${subInfo.subdomain}.workers.dev`;
    } else {
      needsWorkersSubdomain = true;
    }
  } catch (err) {
    if (err.status === 404) {
      needsWorkersSubdomain = true;
    } else {
      throw err;
    }
  }

  return {
    ok: true,
    accountId,
    databaseId,
    databaseName: dbName,
    databaseCreated: dbCreated,
    statementsApplied: sqlStmts.length,
    workerName,
    modulesUploaded: jsFiles,
    secretsUpdated,
    existingSecretsKept: Array.from(existingNames).filter((n) => !secretsUpdated.includes(n)),
    workerUrl,
    needsWorkersSubdomain,
  };
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  deployToCloudflare()
    .then((summary) => {
      console.log(JSON.stringify(summary, null, 2));
    })
    .catch((err) => {
      console.error(JSON.stringify({ ok: false, error: err.message }));
      process.exitCode = 1;
    });
}
