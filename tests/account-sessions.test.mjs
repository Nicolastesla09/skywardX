import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const read = p => readFileSync(new URL("../" + p, import.meta.url), "utf8");

function loadClient(respond) {
  const window = { location: { protocol: "https:" }, Capacitor: { isNativePlatform: () => true }, localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} }, SKYWARD_API_BASE: "https://api.example.test" };
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url, method: init?.method || "GET" });
    return { ok: true, async json() { return { ok: true, ...respond(url) }; } };
  };
  vm.runInNewContext(read("assets/license-client.js"), { window, clearTimeout, setTimeout, AbortController, fetch });
  return { api: window.SkyLicense, calls };
}

test("SkyLicense.listSessions reads GET /api/auth/sessions", async () => {
  const sessions = [{ id: "abcd1234", platform: "web", deviceLabel: "Web", createdAt: 1, lastSeenAt: 2, current: true }];
  const { api, calls } = loadClient(() => ({ sessions }));
  const res = await api.listSessions();
  assert.equal(res.ok, true);
  assert.deepEqual(res.sessions, sessions);
  assert.match(calls[0].url, /\/api\/auth\/sessions$/);
  assert.equal(calls[0].method, "GET");
});

test("SkyLicense.revokeOtherSessions posts to revoke-others", async () => {
  const { api, calls } = loadClient(() => ({ revoked: 2 }));
  const res = await api.revokeOtherSessions();
  assert.equal(res.ok, true);
  assert.equal(res.revoked, 2);
  assert.match(calls[0].url, /\/api\/auth\/sessions\/revoke-others$/);
  assert.equal(calls[0].method, "POST");
});

test("manage-account view has a signed-in devices list with VI/EN copy", () => {
  const html = read("index.html");
  const js = read("assets/account.js");
  for (const id of ["pr-sessions", "pr-sessions-title", "pr-sessions-list", "btn-revoke-other-sessions", "pr-revoke-confirm", "pr-revoke-yes", "pr-revoke-cancel"]) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  for (const s of ["Thiết bị đang đăng nhập", "Signed-in devices", "Đăng xuất các thiết bị khác", "Sign out other devices", "Thiết bị này", "This device"]) {
    assert.ok(js.includes(s), s);
  }
});

test("a failed device-list load explains why and offers a retry", () => {
  const html = read("index.html");
  const js = read("assets/account.js");
  assert.ok(html.includes('id="pr-sessions-error"'));
  assert.ok(html.includes('id="btn-retry-sessions"'));
  assert.match(html, /id="pr-sessions-error"[^>]*role="alert"/);
  for (const s of ["Chưa tải được danh sách thiết bị", "Could not load your devices", "Phiên đăng nhập đã hết hạn", "Your session has expired", "Thử lại", "Retry"]) {
    assert.ok(js.includes(s), s);
  }
  assert.match(js, /sessionError = res\.error/);
});
