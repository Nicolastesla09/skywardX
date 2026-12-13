(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.SkyStorage = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const LOCAL_ONLY_PREFIXES = ["skyward_profile", "skyward_tuvi"];

  function getStore() {
    try {
      return typeof localStorage !== "undefined" && localStorage ? localStorage : null;
    } catch (_) {
      return null;
    }
  }

  function isLocalOnlyKey(key) {
    const s = String(key || "");
    return LOCAL_ONLY_PREFIXES.some((prefix) => s.startsWith(prefix));
  }

  function get(key) {
    try {
      const store = getStore();
      return store ? store.getItem(String(key)) : null;
    } catch (_) {
      return null;
    }
  }

  function set(key, val) {
    try {
      const store = getStore();
      if (!store) return false;
      store.setItem(String(key), String(val));
      return true;
    } catch (_) {
      return false;
    }
  }

  function remove(key) {
    try {
      const store = getStore();
      if (!store) return false;
      store.removeItem(String(key));
      return true;
    } catch (_) {
      return false;
    }
  }

  function getJson(key, fallback) {
    const raw = get(key);
    if (raw === null || raw === undefined || raw === "") return fallback;
    try {
      return JSON.parse(raw);
    } catch (_) {
      return fallback;
    }
  }

  function setJson(key, val) {
    try {
      return set(key, JSON.stringify(val));
    } catch (_) {
      return false;
    }
  }

  function listKeys(prefix) {
    const p = prefix ? String(prefix) : "";
    const out = [];
    try {
      const store = getStore();
      if (!store) return out;
      for (let i = 0; i < store.length; i++) {
        const k = store.key(i);
        if (typeof k === "string" && (!p || k.startsWith(p))) out.push(k);
      }
    } catch (_) {}
    return out;
  }

  return {
    LOCAL_ONLY_PREFIXES,
    isLocalOnlyKey,
    get,
    set,
    remove,
    getJson,
    setJson,
    listKeys,
  };
});
