// SKY-140a: the migrations must be safe on an empty database and on one that already holds data.
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { compare, rowsFrom } from "../../tools/check_d1_schema.mjs";
import { splitSqlStatements } from "../deploy-cloudflare.mjs";

const dir = new URL("../migrations/", import.meta.url);
const files = readdirSync(dir).filter(f => f.endsWith(".sql")).sort();
const read = url => readFileSync(url, "utf8");
const schema = read(new URL("../schema.sql", import.meta.url));
const migrate = db => { for (const f of files) db.exec(read(new URL(f, dir))); };
const tables = db => db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map(r => r.name);
const dump = (db, names) => JSON.stringify(names.map(n => [n, db.prepare(`SELECT rowid AS r, * FROM "${n}" ORDER BY rowid`).all()]));
const master = db => db.prepare("SELECT type, name, sql FROM sqlite_master").all();

const FAKE_ROWS = `
INSERT INTO users VALUES ('usr_1','sub-1','a@example.test',1,'A','', 'pro', 1, 1, 1, 1);
INSERT INTO users VALUES ('usr_2','sub-2','b@example.test',1,'B','', 'explorer', 0, 2, 2, 2);
INSERT INTO user_sessions VALUES ('sid-1','usr_1','web','Web',1,1,9999999999,NULL);
INSERT INTO auth_nonces VALUES ('nonce-1', 5);
INSERT INTO user_entitlements (user_id, provider, entitlement, status, updated_at) VALUES ('usr_2','revenuecat','pro','active',3);
INSERT INTO licenses VALUES ('SKYW-AAAA-BBBB-CCCC','founder','stripe','stripe:o1','a@example.test',3,0,4);
INSERT INTO activations (license_key, activation_id, activated_at, last_seen_at) VALUES ('SKYW-AAAA-BBBB-CCCC','dev-00001',4,4);
INSERT INTO rate_limits VALUES ('login:203.0.113.1', 2, 60);
INSERT INTO founder_sessions VALUES ('fs-1', 99);
INSERT INTO checkout_orders VALUES ('o1','stripe','cs_1','pro',2000,'usd',4);
INSERT INTO order_terms VALUES ('o1','pro_year',365);
INSERT INTO license_expiry VALUES ('SKYW-AAAA-BBBB-CCCC', 123456);
`;

test("the baseline is schema.sql statement for statement", () => {
  assert.deepEqual(splitSqlStatements(read(new URL(files[0], dir))), splitSqlStatements(schema));
});

test("migrations only create things: no drop, delete, update or alter-drop", () => {
  for (const f of files) {
    for (const statement of splitSqlStatements(read(new URL(f, dir)))) {
      assert.match(statement, /^CREATE (TABLE|INDEX|UNIQUE INDEX) IF NOT EXISTS /, `${f}: ${statement.slice(0, 60)}`);
    }
  }
});

test("an empty database gets the 11 baseline tables and the schema check passes", (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(read(new URL(files[0], dir)));
  assert.equal(tables(db).length, 11);
  assert.deepEqual(compare(master(db)).problems, []);
  migrate(db);
  assert.deepEqual(compare(master(db), true).problems, []);
});

test("a database already holding users, sessions, entitlements, licences and orders keeps every row", (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec(schema);                       // as production was created: no migrations table
  db.exec(FAKE_ROWS);
  const names = tables(db);
  const before = dump(db, names);
  migrate(db);
  migrate(db);                           // running it again changes nothing either
  assert.equal(dump(db, names), before);
});

test("the schema check reports a table that drifted", (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(schema);
  db.exec("DROP TABLE founder_sessions; CREATE TABLE founder_sessions (sid TEXT PRIMARY KEY); DROP INDEX idx_users_email;");
  const rows = rowsFrom([{ results: master(db), success: true }]);
  const { problems } = compare(rows);
  assert.ok(problems.some(p => p.startsWith("COLUMNS") && p.includes("founder_sessions")));
  assert.ok(problems.some(p => p.startsWith("MISSING") && p.includes("idx_users_email")));
});
