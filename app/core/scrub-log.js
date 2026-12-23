/* SKY-140c: remove tokens, e-mail addresses, keys and coordinates from an error log before it leaves the
   device. worker/src/feedback.js applies the same rules again; keep the two lists identical
   (tests/feedback-scrub.test.mjs runs both). */
(function (global) {
  var RULES = [
    [/(^|[^\w.+-])[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "$1[email]"],
    [/\bBearer\s+\S+/gi, "Bearer [token]"],
    [/(^|[^\w-])eyJ[\w-]+\.[\w-]+\.[\w-]+/g, "$1[token]"],
    [/\bSKYW(?:-[A-Z0-9]{4}){3}\b/gi, "[key]"],
    [/\b(?:sk|pk|rk|whsec|goog|appl)_\w{8,}|\bAIza[\w-]{20,}|\bya29\.[\w-]+/g, "[key]"],
    [/\b(token|key|secret|password|code|state|session|auth|sid)=[^&\s"']+/gi, "$1=[redacted]"],
    [/\b(lat|lon|lng|latitude|longitude)(["']?\s*[:=]\s*["']?)-?\d+(?:\.\d+)?/gi, "$1$2[coord]"],
    [/-?\d{1,3}(?:\.\d+)?\s*°\s*[NSEW]\b/g, "[coord]"],
    [/-?\d{1,3}\.\d{3,}\s*[,;]\s*-?\d{1,3}\.\d{3,}/g, "[coords]"],
    [/-?\b\d{1,3}\.\d{4,}\b/g, "[number]"],
    [/(^|[^\w-])(?=[\w-]*\d)(?=[\w-]*[A-Za-z])[\w-]{32,}/g, "$1[token]"],
  ];
  global.SkyScrub = function (text) {
    return RULES.reduce(function (s, rule) { return s.replace(rule[0], rule[1]); }, String(text || ""));
  };
})(typeof window !== "undefined" ? window : globalThis);
