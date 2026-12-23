#!/usr/bin/env node
/* Pre-record the spoken feature guides and the narration of the history of the universe (SKY-137).
   Writes assets/audio/guides/<lang>-<hash>.mp3 and assets/audio/guides/manifest.js.
   The app plays a clip when one exists for the exact sentence, and falls back to the device voice otherwise.

   Engines:
     piper (default, free, offline): pip install piper-tts; needs ffmpeg and the two voice models
       (vi_VN-vais1000-medium, CC BY 4.0; en_US-ljspeech-high, public domain) from
       https://huggingface.co/rhasspy/piper-voices — pass their folder with --models=DIR.
     google: Google Cloud Text-to-Speech (needs a billing-enabled key; see below).

   Usage:
     node tools/gen-guide-audio.mjs --dry-run                     # count clips and characters
     node tools/gen-guide-audio.mjs --models=/path/to/voices      # record missing clips with Piper
     ... --python=PATH --ffmpeg=PATH                     # when python3 / ffmpeg are not the right ones (Windows)
     node tools/gen-guide-audio.mjs --prune            # also delete clips no guide uses any more
     node tools/gen-guide-audio.mjs --engine=google --vi=vi-VN-Chirp3-HD-Aoede --en=en-US-Chirp3-HD-Aoede

   Google: the API key is never stored in the repo. Set GOOGLE_TTS_API_KEY, or run where a proxy adds the
   X-Goog-Api-Key header for texttospeech.googleapis.com. Restrict the key to the Text-to-Speech API. */
import { createRequire } from "node:module";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const G = require(join(ROOT, "app/ui/feature-guide.js"));
const S = require(join(ROOT, "assets/story-player.js"));
const N = require(join(ROOT, "app/astronomy/cosmic-narration.js"));
const OUT = join(ROOT, "assets/audio/guides");
const API = "https://texttospeech.googleapis.com/v1";
const LOCALE = { vi: "vi-VN", en: "en-US" };
// best first: Chirp 3 HD, then Neural2, WaveNet, Standard
const TIERS = [/Chirp3-HD/, /Chirp-HD/, /Neural2/, /Wavenet/, /Standard/];
const PREFER = ["Aoede", "Kore", "Leda", "Zephyr"];

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, "").split("="); return [k, v ?? true]; }));
const ENGINE = args.engine === "google" ? "google" : "piper";
const headers = { "Content-Type": "application/json", "X-Goog-Api-Key": process.env.GOOGLE_TTS_API_KEY || "proxy-injected" };

export function clipList() {
  const seen = new Map();
  for (const id of G.ids()) for (const lang of ["vi", "en"]) {
    for (const text of G.speakSentences(id, lang)) { const key = S.clipKey(lang, text); if (!seen.has(key)) seen.set(key, { key, lang, text }); }
  }
  for (const { lang, text } of N.allSentences()) { const key = S.clipKey(lang, text); if (!seen.has(key)) seen.set(key, { key, lang, text }); }
  return [...seen.values()];
}

async function pickVoice(lang) {
  if (args[lang]) return args[lang];
  const r = await fetch(`${API}/voices?languageCode=${LOCALE[lang]}`, { headers });
  if (!r.ok) throw new Error(`voices ${lang}: HTTP ${r.status} ${await r.text()}`);
  const names = ((await r.json()).voices || []).map((v) => v.name).filter((n) => n.startsWith(LOCALE[lang]));
  for (const tier of TIERS) {
    const inTier = names.filter((n) => tier.test(n)).sort();
    if (!inTier.length) continue;
    return PREFER.map((p) => inTier.find((n) => n.endsWith("-" + p))).find(Boolean) || inTier[0];
  }
  throw new Error(`no ${LOCALE[lang]} voice`);
}

const PIPER = { vi: "vi_VN-vais1000-medium", en: "en_US-ljspeech-high" };
const PIPER_CREDIT = { vi: "Piper vi_VN-vais1000-medium (VAIS-1000, CC BY 4.0)", en: "Piper en_US-ljspeech-high (LJ Speech, public domain)" };
/* one Piper process per language: the voice is loaded once and runs on two threads (tools/piper_batch.py); mono 40 kbps MP3 */
function piperRecord(lang, clips) {
  const dir = mkdtempSync(join(tmpdir(), "guide-"));
  try {
    const jobs = join(dir, "jobs.jsonl");
    writeFileSync(jobs, clips.map((c) => JSON.stringify({ key: c.key, say: c.text })).join("\n") + "\n");
    execFileSync(args.python || "python3", [join(ROOT, "tools/piper_batch.py"), join(args.models, PIPER[lang] + ".onnx"), jobs, OUT, args.ffmpeg || "ffmpeg", "40k"], { stdio: ["ignore", "inherit", "inherit"] });
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

async function synth(text, lang, voice) {
  const body = { input: { text }, voice: { languageCode: LOCALE[lang], name: voice }, audioConfig: { audioEncoding: "MP3", sampleRateHertz: 24000 } };
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(`${API}/text:synthesize`, { method: "POST", headers, body: JSON.stringify(body) });
    if (r.ok) return Buffer.from((await r.json()).audioContent, "base64");
    if (attempt < 3 && (r.status === 429 || r.status >= 500)) { await new Promise((ok) => setTimeout(ok, 1500 * (attempt + 1))); continue; }
    throw new Error(`synthesize: HTTP ${r.status} ${await r.text()}`);
  }
}

function writeManifest(keys, voices) {
  const clips = Object.fromEntries([...keys].sort().map((k) => [k, 1]));
  writeFileSync(join(OUT, "manifest.js"),
    "/* Generated by tools/gen-guide-audio.mjs: recorded guide sentences. Do not edit. */\n" +
    `window.SkyGuideClips = ${JSON.stringify({ v: 1, provider: ENGINE === "piper" ? "Piper" : "Google Cloud Text-to-Speech", voices, clips })};\n`);
}

async function main() {
  const list = clipList();
  const chars = list.reduce((n, c) => n + c.text.length, 0);
  mkdirSync(OUT, { recursive: true });
  const missing = list.filter((c) => !existsSync(join(OUT, c.key + ".mp3")));
  console.log(`${list.length} sentences, ${chars} characters in all; ${missing.length} to record (${missing.reduce((n, c) => n + c.text.length, 0)} characters)`);
  if (args["dry-run"]) return;
  const voices = {};
  if (ENGINE === "piper") {
    if (!args.models) throw new Error("--models=DIR (folder with the Piper .onnx voices) is required");
    for (const lang of ["vi", "en"]) if (missing.some((c) => c.lang === lang)) voices[lang] = PIPER_CREDIT[lang];
  } else for (const lang of ["vi", "en"]) if (missing.some((c) => c.lang === lang) || args[lang]) voices[lang] = await pickVoice(lang);
  console.log("voices:", voices);
  let done = 0;
  if (ENGINE === "piper") {
    for (const lang of ["vi", "en"]) {
      const todo = missing.filter((c) => c.lang === lang);
      if (todo.length) piperRecord(lang, todo);
      done += todo.length;
    }
  } else for (const c of missing) {
    writeFileSync(join(OUT, c.key + ".mp3"), await synth(c.text, c.lang, voices[c.lang]));
    if (++done % 10 === 0) console.log(`  ${done}/${missing.length}`);
  }
  const want = new Set(list.map((c) => c.key));
  if (args.prune) for (const f of readdirSync(OUT)) if (f.endsWith(".mp3") && !want.has(f.slice(0, -4))) unlinkSync(join(OUT, f));
  const have = new Set(readdirSync(OUT).filter((f) => f.endsWith(".mp3")).map((f) => f.slice(0, -4)).filter((k) => want.has(k)));
  const prev = (() => { try { const w = {}; new Function("window", require("node:fs").readFileSync(join(OUT, "manifest.js"), "utf8"))(w); return (w.SkyGuideClips || {}).voices || {}; } catch { return {}; } })();
  writeManifest(have, Object.assign({}, prev, voices));
  console.log(`recorded ${done}; manifest lists ${have.size} clips`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main().catch((e) => { console.error(String(e.message || e)); process.exit(1); });
