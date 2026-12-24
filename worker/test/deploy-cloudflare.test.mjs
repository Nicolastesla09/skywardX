import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, cpSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  parseWranglerToml,
  updateWranglerTomlValues,
  splitSqlStatements,
  deployToCloudflare,
} from "../deploy-cloudflare.mjs";

test("parseWranglerToml and updateWranglerTomlValues preserve structure and observability", () => {
  const raw = readFileSync(new URL("../wrangler.toml", import.meta.url), "utf8");
  const parsed = parseWranglerToml(raw);
  assert.equal(parsed.name, "skywardx-api");
  assert.equal(parsed.d1.binding, "DB");
  assert.equal(parsed.d1.databaseName, "skywardx-licenses");
  assert.equal(parsed.vars.BILLING_MODE, "disabled");
  assert.equal(parsed.observability.enabled, true);
  assert.equal(parsed.observability.logs.enabled, true);
  assert.equal(parsed.observability.traces.enabled, true);

  const updated = updateWranglerTomlValues(raw, {
    database_id: "11111111-2222-3333-4444-555555555555",
    GOOGLE_WEB_CLIENT_ID: "test-web-id.apps.googleusercontent.com",
  });
  const reparsed = parseWranglerToml(updated);
  assert.equal(reparsed.d1.databaseId, "11111111-2222-3333-4444-555555555555");
  assert.equal(reparsed.vars.GOOGLE_WEB_CLIENT_ID, "test-web-id.apps.googleusercontent.com");
  assert.equal(reparsed.vars.BILLING_MODE, "disabled");
});

test("splitSqlStatements cleanly splits worker/schema.sql without comment noise", () => {
  const schema = readFileSync(new URL("../schema.sql", import.meta.url), "utf8");
  const stmts = splitSqlStatements(schema);
  assert.ok(stmts.length >= 10);
  assert.ok(stmts.some((s) => s.includes("CREATE TABLE IF NOT EXISTS users")));
  assert.ok(stmts.some((s) => s.includes("CREATE TABLE IF NOT EXISTS user_entitlements")));
  for (const s of stmts) {
    assert.equal(s.startsWith("--"), false);
  }
});

test("deployToCloudflare orchestrates D1 creation, schema apply, Worker upload with keep_bindings, JWT_SECRET generation, and subdomain enablement", async (t) => {
  const tempRoot = mkdtempSync(path.join(tmpdir(), "sky-cf-"));
  const workDir = path.join(tempRoot, "worker");
  cpSync(path.dirname(fileURLToPath(new URL("../wrangler.toml", import.meta.url))), workDir, { recursive: true });
  t.after(() => rmSync(tempRoot, { recursive: true, force: true }));

  const calls = [];
  const uploadedSecrets = new Map();
  let uploadedMetadata = null;
  let existingJwtOnSecondRun = false;

  const mockFetch = async (url, init = {}) => {
    const u = String(url);
    const method = (init.method || "GET").toUpperCase();
    calls.push(`${method} ${u.replace("https://api.cloudflare.com/client/v4", "")}`);
    assert.equal(init.headers.get("Authorization"), "Bearer cf-test-token");

    if (method === "GET" && u.endsWith("/accounts?per_page=20")) {
      return new Response(JSON.stringify({ success: true, result: [{ id: "acc-123", name: "Owner" }] }));
    }
    if (method === "GET" && u.includes("/d1/database?name=skywardx-licenses")) {
      return new Response(JSON.stringify({ success: true, result: existingJwtOnSecondRun ? [{ uuid: "db-uuid-999", name: "skywardx-licenses" }] : [] }));
    }
    if (method === "POST" && u.endsWith("/accounts/acc-123/d1/database")) {
      return new Response(JSON.stringify({ success: true, result: { uuid: "db-uuid-999", name: "skywardx-licenses" } }));
    }
    if (method === "POST" && u.endsWith("/accounts/acc-123/d1/database/db-uuid-999/query")) {
      return new Response(JSON.stringify({ success: true, result: [{ success: true }] }));
    }
    if (method === "PUT" && u.endsWith("/accounts/acc-123/workers/scripts/skywardx-api")) {
      const metaBlob = init.body.get("metadata");
      uploadedMetadata = JSON.parse(await metaBlob.text());
      return new Response(JSON.stringify({ success: true, result: { id: "skywardx-api" } }));
    }
    if (method === "GET" && u.endsWith("/accounts/acc-123/workers/scripts/skywardx-api/secrets")) {
      const list = Array.from(uploadedSecrets.keys()).map((name) => ({ name, type: "secret_text" }));
      return new Response(JSON.stringify({ success: true, result: list }));
    }
    if (method === "PUT" && u.endsWith("/accounts/acc-123/workers/scripts/skywardx-api/secrets")) {
      const body = JSON.parse(init.body);
      uploadedSecrets.set(body.name, body.text);
      return new Response(JSON.stringify({ success: true, result: { name: body.name } }));
    }
    if (method === "GET" && u.endsWith("/accounts/acc-123/workers/subdomain")) {
      return new Response(JSON.stringify({ success: true, result: { subdomain: "skyward-owner" } }));
    }
    if (method === "POST" && u.endsWith("/accounts/acc-123/workers/scripts/skywardx-api/subdomain")) {
      return new Response(JSON.stringify({ success: true, result: { enabled: true } }));
    }
    throw new Error(`Unexpected fetch: ${method} ${u}`);
  };

  // First run: creates D1, writes wrangler.toml, uploads Worker, auto-generates JWT_SECRET, sets GOOGLE_WEB_CLIENT_SECRET
  const first = await deployToCloudflare({
    apiToken: "cf-test-token",
    workerDir: workDir,
    fetch: mockFetch,
    env: {},
    googleWebClientId: "12345-abc.apps.googleusercontent.com",
    secrets: { GOOGLE_WEB_CLIENT_SECRET: "gsec-xyz" },
  });

  assert.equal(first.ok, true);
  assert.equal(first.accountId, "acc-123");
  assert.equal(first.databaseId, "db-uuid-999");
  assert.equal(first.databaseCreated, true);
  assert.equal(first.workerUrl, "https://skywardx-api.skyward-owner.workers.dev");
  assert.deepEqual(uploadedMetadata.keep_bindings, ["secret_text"]);
  assert.equal(uploadedMetadata.observability.enabled, true);
  assert.equal(uploadedMetadata.observability.traces.enabled, true);
  assert.ok(uploadedMetadata.bindings.some((b) => b.type === "d1" && b.name === "DB" && b.id === "db-uuid-999"));
  assert.ok(uploadedMetadata.bindings.some((b) => b.type === "plain_text" && b.name === "BILLING_MODE" && b.text === "disabled"));
  assert.ok(uploadedSecrets.get("JWT_SECRET").length >= 32);
  assert.equal(uploadedSecrets.get("GOOGLE_WEB_CLIENT_SECRET"), "gsec-xyz");

  const updatedToml = parseWranglerToml(readFileSync(path.join(workDir, "wrangler.toml"), "utf8"));
  assert.equal(updatedToml.d1.databaseId, "db-uuid-999");
  assert.equal(updatedToml.vars.GOOGLE_WEB_CLIENT_ID, "12345-abc.apps.googleusercontent.com");

  // Second run: reuses existing D1 & preserves existing JWT_SECRET without overwriting
  existingJwtOnSecondRun = true;
  const jwtBefore = uploadedSecrets.get("JWT_SECRET");
  const second = await deployToCloudflare({
    apiToken: "cf-test-token",
    workerDir: workDir,
    fetch: mockFetch,
    env: {},
  });
  assert.equal(second.databaseCreated, false);
  assert.equal(uploadedSecrets.get("JWT_SECRET"), jwtBefore);
  assert.deepEqual(second.secretsUpdated, []);
  assert.ok(second.existingSecretsKept.includes("JWT_SECRET"));
});
