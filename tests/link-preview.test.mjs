// SKY-146: a shared link shows a picture and words in both languages, without running any script.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL("../" + p, import.meta.url));
const head = read("index.html").toString().split("</head>")[0];
const meta = (key) => head.match(new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`))?.[1];

test("title and description are static and speak Vietnamese and English", () => {
  for (const k of ["og:title", "twitter:title"]) assert.match(meta(k), /Bản đồ sao.*Live star map/);
  for (const k of ["og:description", "twitter:description"]) assert.match(meta(k), /bầu trời.*See the stars/);
});

test("the preview picture is 1200x630, at an absolute address, with its sources recorded", () => {
  assert.equal(meta("twitter:card"), "summary_large_image");
  assert.equal(meta("og:image"), "https://skywardx.pages.dev/assets/og/skywardx-og.jpg");
  assert.equal(meta("twitter:image"), meta("og:image"));
  const b = read("assets/og/skywardx-og.jpg");
  let i = 2, size = null;
  while (i < b.length && !size) {   // walk the JPEG segments to the frame header
    const marker = b[i + 1];
    if (marker >= 0xc0 && marker <= 0xc3) size = [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + b.readUInt16BE(i + 2);
  }
  assert.deepEqual(size, [1200, 630]);
  assert.ok(b.length < 300000);
  assert.match(read("assets/og/CREDITS.md").toString(), /CC BY-SA 4\.0/);
});
