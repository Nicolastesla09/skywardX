// SKY-243: what the three displays show until the trip takes them over. Plain 2D drawing in CSS pixels; no DOM
// beyond the context handed in.
const INK = "#e9f0ee", SOFT = "#8fabb6", AMBER = "#ffb650", LINE = "#1d3440", BACK = "#040a10";
const SANS = "'Be Vietnam Pro', system-ui, sans-serif", MONO = "'JetBrains Mono', ui-monospace, monospace";

function base(g, w, h) {
  g.fillStyle = BACK;
  g.fillRect(0, 0, w, h);
}
// the largest size, not above `size`, at which `text` fits in `room`
function fit(g, text, size, room, family, weight) {
  size = Math.max(11, Math.round(size));                      // never smaller than this on any screen
  g.font = `${weight} ${size}px ${family}`;
  const wide = g.measureText(text).width;
  if (wide > room) g.font = `${weight} ${Math.max(11, Math.floor(size * room / wide))}px ${family}`;
}
function words(g, text, x, y, size, room, color, family = SANS, weight = 500, align = "left") {
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = "alphabetic";
  fit(g, text, size, room, family, weight);
  g.fillText(text, x, y, room);
}
function frame(g, w, h, title, right) {
  const s = Math.max(11, Math.round(h * .085)), pad = Math.round(w * .06);
  words(g, title, pad, pad * .4 + s, s, w * .6, SOFT, SANS, 600);
  if (right && w >= 150) words(g, right, w - pad, pad * .4 + s, s, w * .32, SOFT, MONO, 500, "right");
  g.fillStyle = LINE;
  g.fillRect(pad, Math.round(pad * .8 + s), w - 2 * pad, 1);
  return { s, pad, top: pad * .8 + s };
}

export function paintSpeed(g, w, h, d, vi) {
  base(g, w, h);
  const { s, pad, top } = frame(g, w, h, vi ? "TỐC ĐỘ" : "SPEED");
  words(g, d.speed, pad, top + h * .30, Math.round(h * .22), w - 2 * pad, INK, MONO, 500);
  words(g, d.word, pad, top + h * .30 + s * 1.7, s * 1.1, w - 2 * pad, AMBER, SANS, 500);
  const n = 24, gap = (w - 2 * pad) / n, lit = Math.round(d.value * n);
  for (let i = 0; i < n; i++) {
    g.fillStyle = i < lit ? AMBER : "#16303c";
    g.fillRect(pad + i * gap, h - pad - h * .10 * (.45 + .55 * i / n), Math.max(1, gap - 2), h * .10 * (.45 + .55 * i / n));
  }
}

export function paintGoal(g, w, h, d, vi) {
  base(g, w, h);
  const { s, pad, top } = frame(g, w, h, d.course ? (vi ? "ĐƯỜNG BAY" : "THE ROAD") : (vi ? "ĐIỂM NGẮM" : "IN VIEW"));
  words(g, d.label, pad, top + h * .22, Math.round(h * .17), w - 2 * pad, INK, SANS, 600);
  words(g, d.range, pad, top + h * .22 + h * .17, Math.round(h * .12), w - 2 * pad, AMBER, MONO, 500);
  const y = h - pad - s * 1.5, x0 = pad + 4, x1 = w - pad - 4;
  g.fillStyle = "#2a4a58";
  g.fillRect(x0, y - 1, x1 - x0, 2);
  if (d.share !== null) {
    g.fillStyle = AMBER;
    g.fillRect(x0, y - 2, (x1 - x0) * d.share, 4);
  }
  for (const [x, r] of [[x0, 4], [x1, 5]]) {
    g.beginPath();
    g.arc(x, y, r, 0, 2 * Math.PI);
    g.fillStyle = INK;
    g.fill();
  }
  if (d.share !== null) {
    g.beginPath();
    g.arc(x0 + (x1 - x0) * d.share, y, 6, 0, 2 * Math.PI);
    g.fillStyle = AMBER;
    g.fill();
  }
  words(g, d.from, pad, h - pad * .35, s, w * .42, SOFT);
  words(g, d.to, w - pad, h - pad * .35, s, w * .42, SOFT, SANS, 500, "right");
}

export function paintHeading(g, w, h, d, vi) {
  base(g, w, h);
  const { s, pad, top } = frame(g, w, h, vi ? "HƯỚNG MŨI" : "HEADING", d.craft);
  const r = Math.min((h - top) * .42, w * .30), cx = w / 2, cy = top + (h - top) * .52;
  g.save();
  g.translate(cx, cy);
  g.strokeStyle = "#2a4a58";
  g.lineWidth = 1.5;
  for (const k of [1, .66]) {
    g.beginPath();
    g.arc(0, 0, r * k, 0, 2 * Math.PI);
    g.stroke();
  }
  for (let i = 0; i < 36; i++) {
    g.save();
    g.rotate(i * Math.PI / 18);
    g.fillStyle = i % 9 ? "#3d6272" : INK;
    g.fillRect(-.75, -r, 1.5, i % 9 ? r * .09 : r * .17);
    g.restore();
  }
  g.rotate(d.bearing * Math.PI / 180);
  g.fillStyle = AMBER;
  g.beginPath();
  g.moveTo(0, -r * .80);
  g.lineTo(r * .17, r * .30);
  g.lineTo(0, r * .14);
  g.lineTo(-r * .17, r * .30);
  g.fill();
  g.restore();
  words(g, String((Math.round(d.bearing) + 360) % 360).padStart(3, "0") + "°", w - pad, h - pad * .5, s * 1.3, w * .3, INK, MONO, 500, "right");
}
