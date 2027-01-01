// SKY-244. This trip, as a navigator would draw it: from where, to where, where you are, how far is done and left, and
// when you get there. tripState() is plain numbers from the ship's course; drawTrip() paints them on any 2D canvas,
// the chart and the cockpit's middle screen alike. Node may import this file.
import { marks, dayMark } from "./journey.mjs";
import { Flight, KM_PER_LY, equatorial } from "./navigation.mjs";
import { at as roadAt, along } from "./voyage.mjs";
import { galaxyFrame } from "./galaxy-axis.mjs";
import { measure, span, speed, clock, date } from "./map.mjs";

export const GOLD = "#ffd493", IVORY = "#f3efe4", MUTED = "#a9bcc8", FAINT = "#41586a";
const FONT = "'Be Vietnam Pro', system-ui, sans-serif";
const NEAR_END = .015;             // closer to an end than this share of the road, the ship cannot be told from it
const PLACE = m => !/^(aboard|earth|day):/.test(m.id);   // marks that are places along the road

// ---------------------------------------------------------------- the road and its marks

const roads = new WeakMap(), curves = new WeakMap();
// Every mark of the course, with the distance and the ship second at which it is passed, in road order.
export function roadPlaces(c) {
  let found = roads.get(c);
  if (!found || found.skip !== (c.skip || 0)) {
    found = { skip: c.skip || 0, list: marks(c).map(m => ({ ...m, x: m.x ?? roadAt(c.road, m.ship).x, ship: m.ship ?? along(c.road, m.x).ship }))
      .sort((a, b) => a.x - b.x) };
    roads.set(c, found);
  }
  return found.list;
}
// The second of the course at which a compressed trip (which eases in and out) reaches a mark: asked of the flight
// itself, on a copy of the course, and remembered.
export function secondsTo(c, mark, places = []) {
  if (c.mode === "real") return mark.ship;
  if (mark.at !== undefined) return mark.at;
  const probe = new Flight(places);
  let low = 0, high = c.seconds;
  for (let i = 0; i < 30; i++) {
    const copy = { ...c, wall: false, t: (low + high) / 2 };
    probe.course = copy; probe.advance(0, 0);
    if (copy.state.x < mark.x) low = (low + high) / 2; else high = (low + high) / 2;
  }
  return mark.at = high;
}
export const hasPassed = (c, m) => c.passed ? c.passed.includes(m.id) : c.state.x >= m.x;
// The next thing that happens on the road, and in how many seconds at ×1; none left: arrival.
export function nextMark(c, places = []) {
  let next = roadPlaces(c).find(m => !hasPassed(c, m)), when = next ? secondsTo(c, next, places) : c.seconds;
  // On a real voyage the next day aboard may come sooner than the next mark.
  if (c.mode === "real") {
    const lived = (c.aboard || 0) - (c.skip || 0), day = Math.floor((lived + c.t) / 86400) + 1;
    if (day > 1 && day !== 100 && day * 86400 - lived < Math.min(when, c.seconds)) { next = dayMark(day); when = day * 86400 - lived; }
  }
  return { mark: next && when < c.seconds ? next : null, in: Math.max(0, Math.min(when, c.seconds) - c.t) };
}

// A round length (1, 2 or 5 times a power of ten) not under d, counted in km or in light-years.
export function roundSpan(d) {
  const unit = d < .001 ? 1 / KM_PER_LY : 1, v = d / unit, ten = 10 ** Math.floor(Math.log10(v));
  return unit * ten * [1, 2, 5, 10].find(k => k * ten >= v * (1 - 1e-9));
}
// When the ship is too close to an end to be told apart from it: that end, magnified. Otherwise null.
export function magnify(x, left, length) {
  const near = x <= left ? "start" : "end", d = Math.max(0, Math.min(x, left));
  if (!(length > 0) || d >= length * NEAR_END) return null;
  const floor = Math.min(1000 / KM_PER_LY, length / 50);
  const size = Math.min(roundSpan(Math.max(d * 1.6, floor)), length / 20);
  return { end: near, span: size, times: length / size, share: d / size };
}

// Speed as a share of light against distance done, both as shares: the law of the road itself.
function curve(c) {
  let out = curves.get(c);
  if (!out) {
    out = [];
    // Closer together near the two ends, where the speed changes fastest.
    for (let i = 0; i <= 120; i++) {
      const share = (1 - Math.cos(Math.PI * i / 120)) / 2;
      out.push([share, along(c.road, share * c.length).beta]);
    }
    curves.set(c, out);
  }
  return out;
}

/* Everything the drawings need, from the ship as it is at `now`; null with no course.
   pace: how many voyage seconds go by in one of yours (SKY-245). */
export function tripState(ship, now = Date.now(), { pace = 1 } = {}) {
  const c = ship.course;
  if (!c) return null;
  const s = c.state, length = c.length, share = length > 0 ? Math.min(1, Math.max(0, s.x / length)) : 1;
  const left = Math.max(0, c.seconds - c.t);
  return {
    from: c.origin, to: c.target, mode: c.mode, length, x: s.x, left: s.left, share,
    timeShare: c.seconds > 0 ? Math.min(1, c.t / c.seconds) : 1,
    phase: s.phase, beta: s.beta, top: c.road.beta,
    turn: { share: .5, done: share >= .5, in: Math.max(0, c.seconds / 2 - c.t) },
    marks: roadPlaces(c).filter(PLACE).map(m => ({ id: m.id, vi: m.vi, en: m.en, share: m.x / length, passed: hasPassed(c, m) })),
    next: nextMark(c, ship.list),
    clocks: { ship: s.ship, earth: s.earth }, secondsLeft: left, pace,
    // A real voyage arrives at a moment fixed at departure, less what was hurried.
    arrive: c.mode === "real" ? c.began + (c.seconds - (c.skip || 0)) * 1000 : now + left * 1000,
    magnify: magnify(s.x, s.left, length), curve: curve(c)
  };
}

// Where the ship lies, in a sentence, when it is under no course.
export function whereText(ship, lang) {
  const home = ship.list.find(p => p.id === "earth"), d = ship.position.distanceTo(home.pos);
  return (lang === "vi" ? "Bạn ở đây, cách Trái Đất " : "You are here, ") + measure(d, lang) + (lang === "vi" ? "" : " from Earth");
}

export const percent = (share, lang) => {
  const p = share * 100, digits = p > 0 && p < 1 ? 2 : p > 99 && p < 100 ? 2 : p < 10 ? 1 : 0, k = 10 ** digits;
  const write = (n, d) => n.toLocaleString(lang === "vi" ? "vi-VN" : "en-US", { maximumFractionDigits: d }) + "%";
  // Never "100%" before the end, nor "0%" after the start.
  if (p > 0 && p < .01) return "<" + write(.01, 2);
  if (p < 100 && p > 99.99) return ">" + write(99.99, 2);
  return write(p >= 100 ? 100 : p <= 0 ? 0 : Math.floor(p * k + 1e-9) / k, digits);
};
export const paceText = (pace, lang) => pace > 1 ? (lang === "vi" ? "thời gian chạy nhanh ×" + Math.round(pace).toLocaleString("vi-VN") + ", vật lý không đổi"
  : "time running ×" + Math.round(pace).toLocaleString("en-US") + " faster, same physics") : "";

// ---------------------------------------------------------------- painting

const font = (size, weight = 400) => weight + " " + Math.round(size * 10) / 10 + "px " + FONT;
// The words cut to a width, with an ellipsis.
export function cut(ctx, text, width) {
  if (ctx.measureText(text).width <= width) return text;
  let n = text.length;
  while (n > 1 && ctx.measureText(text.slice(0, n) + "…").width > width) n--;
  return text.slice(0, n).trimEnd() + "…";
}
// Words centred on x as far as the edges allow; returns the box taken.
function words(ctx, text, x, y, { size, color = IVORY, weight = 400, align = "center", min = 0, max }) {
  ctx.font = font(size, weight); ctx.fillStyle = color;
  const show = cut(ctx, text, max - min), w = ctx.measureText(show).width;
  let left = align === "left" ? x : align === "right" ? x - w : x - w / 2;
  left = Math.max(min, Math.min(max - w, left));
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  ctx.fillText(show, left, y);
  return [left, y - size * .8, left + w, y + size * .25];
}
// Break words into lines no wider than `width`.
export function wrap(ctx, text, width, most = 2) {
  const lines = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? line + " " + word : word;
    if (line && ctx.measureText(next).width > width) { lines.push(line); line = word; }
    else line = next;
  }
  if (line) lines.push(line);
  if (lines.length > most) lines.splice(most - 1, lines.length, lines.slice(most - 1).join(" "));
  return lines.map(l => cut(ctx, l, width));
}
const disc = (ctx, x, y, r, fill, stroke, line = 1.5) => {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = line; ctx.stroke(); }
};
const stroke = (ctx, points, color, width, dash = []) => {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash);
  ctx.beginPath(); points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); ctx.setLineDash([]);
};
// The ship: a small dart pointing along the road, nose back while it brakes.
function dart(ctx, x, y, r, back, color = IVORY) {
  const d = back ? -1 : 1;
  ctx.beginPath(); ctx.moveTo(x + d * r * 1.35, y); ctx.lineTo(x - d * r, y - r * .85); ctx.lineTo(x - d * r * .45, y);
  ctx.lineTo(x - d * r, y + r * .85); ctx.closePath();
  ctx.lineWidth = 3; ctx.strokeStyle = "#04080d"; ctx.stroke(); ctx.fillStyle = color; ctx.fill();
}

export const TEXT = {
  vi: { here: "Bạn đang ở đây", done: "Đã đi", left: "Còn", turn: "Nửa đường", flip: "Nửa đường: quay đuôi để giảm tốc", speed: "Vận tốc",
    top: "cao nhất", arrive: "Tới nơi", next: "Sắp tới", in: "sau", from: "Xuất phát", to: "Đích",
    zoomStart: "đầu tiên, phóng to", zoomEnd: "cuối cùng, phóng to", light: "tốc độ ánh sáng", nearly: "Gần bằng tốc độ ánh sáng suốt gần cả đường" },
  en: { here: "You are here", done: "Done", left: "To go", turn: "Half way", flip: "Half way: turn tail first to slow down", speed: "Speed",
    top: "top", arrive: "Arrival", next: "Next", in: "in", from: "From", to: "To",
    zoomStart: "at the start, magnified", zoomEnd: "at the end, magnified", light: "speed of light", nearly: "Close to the speed of light nearly all the way" }
};

/* The whole trip in a box of w × h (the caller has set the transform and cleared). The road is to scale by distance.
   opts: lang, dense (a screen seen from the seat: bigger type, fewer words), images(place, size) → canvas or null. */
export function drawTrip(ctx, w, h, state, { lang = "vi", dense = false, images } = {}) {
  const T = TEXT[lang === "en" ? "en" : "vi"];
  if (h < 170 || w < 250) return drawSmall(ctx, w, h, state, lang, T);
  const f = dense ? Math.max(12, Math.min(h * .068, w * .034)) : Math.max(12, Math.min(15, w / 46, h / 17));
  const big = f * 1.2, small = Math.max(12, f * .92);
  const pad = Math.max(8, f * .9), x0 = pad + 6, x1 = w - pad - f * 1.15, X = share => x0 + (x1 - x0) * share;
  const max = w - pad;
  ctx.save();
  ctx.lineCap = "round"; ctx.lineJoin = "round";

  // From where, to where.
  const half = (w - 3 * pad) / 2;
  ctx.font = font(big, 600);
  const names = [cut(ctx, state.from.name[lang], half), cut(ctx, state.to.name[lang], half)];
  words(ctx, names[0], pad, pad + big * .8, { size: big, weight: 600, align: "left", min: pad, max });
  words(ctx, names[1], w - pad, pad + big * .8, { size: big, weight: 600, align: "right", color: GOLD, min: pad, max });
  let top = pad + big * 1.1;
  if (h > 260) {
    words(ctx, T.from, pad, top + small, { size: small, color: MUTED, align: "left", min: pad, max });
    words(ctx, T.to, w - pad, top + small, { size: small, color: MUTED, align: "right", min: pad, max });
    top += small * 1.3;
  }

  // The layout below the names: road, figures, (magnified end), speed, footer.
  const foot = [];
  const eta = state.arrive ? date(state.arrive, lang) : "";
  const leftWords = T.left + " " + span(state.secondsLeft, lang);
  const pace = paceText(state.pace, lang);
  foot.push({ text: leftWords + (eta ? " · " + T.arrive.toLowerCase() + " " + eta : ""), color: IVORY, size: f, weight: 600 });
  if (pace) foot.push({ text: pace, color: GOLD, size: small });
  else if (state.next?.mark) foot.push({ text: T.next + ": " + state.next.mark[lang] + ", " + T.in + " " + span(state.next.in, lang), color: MUTED, size: small });
  // Footer lines, wrapped, from the bottom up.
  const lines = [];
  for (const part of foot) {
    ctx.font = font(part.size, part.weight);
    for (const text of wrap(ctx, part.text, w - 2 * pad)) lines.push({ ...part, text });
  }
  const footHeight = lines.reduce((sum, l) => sum + l.size * 1.3, 0);

  const zoom = state.magnify;
  // The speed curve takes what it needs, not all there is: what is over goes above and below the road.
  const bottom = h - footHeight - pad * .7;
  const under = f * 1.7 + small * 3.3 + (zoom ? f * 2.4 + small * 1.7 : 0);
  const tall = Math.max(0, Math.min(bottom - (top + f * 3.1 + under), Math.max(120, Math.min(w * .26, h * .46))));
  const spare = Math.max(0, bottom - (top + f * 3.1 + under) - tall);
  const roadY = top + f * 3.1 + spare * .5;
  // Flag: you are here. On the magnified end when the ship is too close to an end to show on the road itself.
  const atEnd = zoom ? (zoom.end === "start" ? 0 : 1) : null;
  const sx = X(zoom ? atEnd : state.share);
  const back = state.phase === "fall" && state.mode === "real";

  // The road: behind bright and thick, ahead thin.
  stroke(ctx, [[X(state.share), roadY], [x1, roadY]], FAINT, 2);
  stroke(ctx, [[x0, roadY], [X(state.share), roadY]], GOLD, 4);
  // Half-way: a tick across the road.
  const hx = X(.5);
  stroke(ctx, [[hx, roadY - f * .55], [hx, roadY + f * .55]], state.turn.done ? GOLD : MUTED, 1.5);
  // Marks, true to distance.
  for (const m of state.marks) {
    if (m.id === "midpoint" || m.share <= .004 || m.share >= .996) continue;
    disc(ctx, X(m.share), roadY, 2.6, m.passed ? GOLD : "#0a1520", m.passed ? GOLD : MUTED, 1.2);
  }
  // The two ends: a small dot where you left, the goal as a picture or a ring.
  disc(ctx, x0, roadY, 4.5, GOLD);
  const goal = images?.(state.to, Math.round(f * 4));
  if (goal) ctx.drawImage(goal, x1 - f * 1.15, roadY - f * 1.15, f * 2.3, f * 2.3);
  else disc(ctx, x1, roadY, 6, "#0a1520", GOLD, 2);

  if (!zoom) {
    dart(ctx, sx, roadY, f * .55, back);
    stroke(ctx, [[sx, roadY - f * .75], [sx, roadY - f * 1.35]], IVORY, 1);
    ctx.font = font(f, 600);
    words(ctx, T.here + " · " + percent(state.share, lang), sx, roadY - f * 1.65, { size: f, weight: 600, min: pad, max });
  } else disc(ctx, sx, roadY, f * .42, null, IVORY, 1.5);

  // How far done and how far left, under the two ends.
  let y = roadY + f * 1.7;
  ctx.font = font(small);
  const done = T.done + " " + measure(state.x, lang), rest = T.left + " " + measure(state.left, lang);
  const doneBox = [pad, y, pad + ctx.measureText(done).width];
  words(ctx, done, pad, y, { size: small, align: "left", min: pad, max });
  if (ctx.measureText(done).width + ctx.measureText(rest).width + pad > w - 2 * pad) y += small * 1.3;
  words(ctx, rest, w - pad, y, { size: small, align: "right", min: pad, max });
  ctx.font = font(small);
  const gap = [doneBox[2] + 8, w - pad - ctx.measureText(rest).width - 8];
  if (y === doneBox[1] && ctx.measureText(T.turn).width < gap[1] - gap[0])
    words(ctx, T.turn, hx, y, { size: small, color: MUTED, min: gap[0], max: gap[1] });
  y += small * .7;

  // The magnified end: a second road, the same scale all along it, with the ship where it truly is.
  if (zoom) {
    const a = atEnd ? x0 + (x1 - x0) * .4 : x0, b = atEnd ? x1 : x0 + (x1 - x0) * .6, zy = y + f * 2.4;
    stroke(ctx, [[sx, roadY + f * .45], [a, zy - f * .5]], FAINT, 1, [3, 3]);
    stroke(ctx, [[sx, roadY + f * .45], [b, zy - f * .5]], FAINT, 1, [3, 3]);
    const zx = atEnd ? b - (b - a) * zoom.share : a + (b - a) * zoom.share;
    stroke(ctx, [[zx, zy], [b, zy]], FAINT, 2);
    stroke(ctx, [[a, zy], [zx, zy]], GOLD, 4);
    disc(ctx, atEnd ? b : a, zy, 4.5, atEnd ? "#0a1520" : GOLD, GOLD, 2);
    stroke(ctx, [[atEnd ? a : b, zy - 5], [atEnd ? a : b, zy + 5]], MUTED, 1);
    dart(ctx, zx, zy, f * .55, back);
    words(ctx, T.here, zx, zy - f * .85, { size: f, weight: 600, min: pad, max });
    // What stretch this is, under it: its length, never a factor nobody can read.
    words(ctx, measure(zoom.span, lang) + " " + (atEnd ? T.zoomEnd : T.zoomStart), (a + b) / 2, zy + small * 1.45, { size: small, color: MUTED, min: pad, max });
    y = zy + small * 1.8;
  }

  // Speed against distance, under the road on the same scale.
  const ceiling = y + small * 2.2, floor = Math.min(bottom - small * .3, ceiling + Math.max(tall, 30));
  if (floor - ceiling > 26) {
    // A fast road is drawn under the speed of light, which the curve nears and never reaches.
    const fast = state.top > .5, V = beta => floor - (floor - ceiling) * (fast ? beta / 1.08 : state.top > 0 ? beta / state.top : 0);
    const curve = state.curve, past = curve.filter(p => p[0] < state.share).map(([s, b]) => [X(s), V(b)]);
    past.push([X(state.share), V(state.beta)]);
    ctx.beginPath(); ctx.moveTo(x0, floor);
    for (const [px, py] of past) ctx.lineTo(px, py);
    ctx.lineTo(X(state.share), floor); ctx.closePath();
    ctx.fillStyle = "#ffd49326"; ctx.fill();
    stroke(ctx, [[x0, floor], [x1, floor]], "#2a3c4a", 1);
    if (fast) {
      stroke(ctx, [[x0, V(1)], [x1, V(1)]], MUTED, 1, [5, 4]);
      words(ctx, T.light, x1, V(1) - 4, { size: small, color: MUTED, align: "right", min: pad, max });
    }
    stroke(ctx, curve.map(([s, b]) => [X(s), V(b)]), FAINT, 1.5);
    stroke(ctx, past, GOLD, 2);
    stroke(ctx, [[hx, floor], [hx, ceiling]], "#2f4556", 1, [2, 4]);
    // On a road so long the curve is flat from end to end: say what that means.
    if (state.top > .9995) words(ctx, T.nearly, (x0 + x1) / 2, (V(1) + floor) / 2 + small * .35, { size: small, color: MUTED, min: x0 + 4, max: x1 - 4 });
    disc(ctx, X(state.share), V(state.beta), 3.5, IVORY, "#04080d", 2);
    words(ctx, T.speed + " " + speed(state.beta, lang), pad, ceiling - small * .55, { size: small, align: "left", min: pad, max: hx + (w - pad - hx) * .2 });
    ctx.font = font(small);
    const peak = T.top + " " + speed(state.top, lang);
    if (ctx.measureText(peak).width < (w - pad - hx) * .8)
      words(ctx, peak, w - pad, ceiling - small * .9, { size: small, color: MUTED, align: "right", min: pad, max });
  }

  let ly = h - footHeight - pad * .45;
  for (const line of lines) {
    ly += line.size * 1.15;
    words(ctx, line.text, pad, ly, { size: line.size, weight: line.weight, color: line.color, align: "left", min: pad, max });
    ly += line.size * .15;
  }
  ctx.restore();
}

// A screen too small for the whole drawing: from and to, the road with the ship, what is left.
function drawSmall(ctx, w, h, state, lang, T) {
  const f = Math.max(12, Math.min(h * .12, w * .06)), pad = w < 140 ? 3 : f * .5, max = w - pad;
  const x0 = pad + 5, x1 = max - 7, X = share => x0 + (x1 - x0) * share;
  ctx.save();
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.font = font(f, 600);
  const names = [state.from.name[lang], state.to.name[lang]];
  const widths = names.map(name => ctx.measureText(name).width);
  const space = w - 2 * pad - 4;
  const first = Math.max(Math.min(widths[0], space / 2), space - widths[1]);
  words(ctx, names[0], pad, pad + f * .85, { size: f, weight: 600, align: "left", min: pad, max: pad + first });
  words(ctx, names[1], max, pad + f * .85, { size: f, weight: 600, color: GOLD, align: "right", min: pad + first + 4, max });
  // The compact display has room for one ruler. When it is magnified, only the
  // near endpoint is a world. A tick marks the cut and the caption gives the scale.
  const zoom = state.magnify, start = zoom?.end === "start";
  const roadY = Math.max(pad + f * 2.7, h * .46);
  const sx = X(zoom ? (start ? zoom.share : 1 - zoom.share) : state.share);
  stroke(ctx, [[sx, roadY], [x1, roadY]], FAINT, 2);
  stroke(ctx, [[x0, roadY], [sx, roadY]], GOLD, 4);
  const tick = zoom ? (start ? x1 : x0) : X(.5);
  stroke(ctx, [[tick, roadY - 4], [tick, roadY + 4]], state.turn.done ? GOLD : MUTED, 1.5);
  if (!zoom || start) disc(ctx, x0, roadY, 3.5, GOLD);
  if (!zoom || !start) disc(ctx, x1, roadY, 5, "#0a1520", GOLD, 2);
  dart(ctx, sx, roadY, f * .5, state.phase === "fall" && state.mode === "real");
  const near = start ? (lang === "vi" ? "Vừa rời " : "Just left ") + state.from.name[lang]
    : (lang === "vi" ? "Sắp tới " : "Approaching ") + state.to.name[lang];
  const label = zoom ? near : percent(state.share, lang);
  words(ctx, label, zoom ? w / 2 : sx, roadY - f * .75, { size: f, weight: 600, min: pad, max });
  const below = [];
  ctx.font = font(f);
  if (zoom) {
    const scale = lang === "vi" ? "phóng to" : "magnified";
    const detail = scale + " · " + measure(zoom.span, lang);
    below.push([ctx.measureText(detail).width <= max - pad ? detail : scale, GOLD]);
  }
  let left = T.left + " " + measure(state.left, lang);
  if (ctx.measureText(left).width > max - pad && state.left < .001) {
    left = T.left + " " + (state.left * KM_PER_LY).toLocaleString(lang === "vi" ? "vi-VN" : "en-US", { maximumSignificantDigits: 6 }) + " km";
  }
  below.push([left, IVORY]);
  const time = span(state.secondsLeft, lang);
  below.push(state.pace > 1 ? ["×" + Math.round(state.pace).toLocaleString(lang === "vi" ? "vi-VN" : "en-US") + " · " + time, GOLD] : [time, MUTED]);
  let y = roadY + f * 1.55;
  for (const [text, color] of below) {
    if (y > h - 3) break;
    words(ctx, text, w / 2, y, { size: f, color, min: pad, max });
    y += f * 1.25;
  }
  ctx.restore();
}

// With no course: where the ship is, and the place marked.
export function drawIdle(ctx, w, h, { where, to, distance }, { lang = "vi" } = {}) {
  const f = Math.max(12, Math.min(h * .1, w * .055)), pad = Math.max(6, f * .7), max = w - pad;
  ctx.save();
  ctx.font = font(f * 1.15, 600);
  const lines = wrap(ctx, where, w - 2 * pad, 3);
  const repeat = to?.id === "earth";
  let y = repeat ? (h - (lines.length - 1) * f * 1.45) / 2 + f * .4 : pad + f;
  for (const line of lines) {
    words(ctx, line, w / 2, y, { size: f * 1.15, weight: 600, min: pad, max });
    y += f * 1.45;
  }
  if (to && !repeat && y + f * 2.6 < h) {
    words(ctx, (lang === "vi" ? "Đang ngắm: " : "In view: ") + to.name[lang], w / 2, y + f * .9, { size: f, color: GOLD, min: pad, max });
    words(ctx, measure(distance, lang), w / 2, y + f * 2.4, { size: f, color: MUTED, min: pad, max });
  }
  ctx.restore();
}

// ---------------------------------------------------------------- the two side screens of the cockpit

// Left: how fast, the two clocks, the pace of time.
export function drawSpeed(ctx, w, h, { beta = 0, rate, clocks, pace = 1, warp = false }, { lang = "vi" } = {}) {
  const f = Math.max(12, Math.min(h * (h < 190 ? .105 : .072), w * .075)), pad = f * .6, max = w - pad;
  // The type size at which the words still fit the screen, never under 12.
  const fitting = (text, size, weight) => { ctx.font = font(size, weight); return Math.max(12, Math.min(size, size * (w - 2 * pad) / ctx.measureText(text).width)); };
  ctx.save();
  if (h < 190) {
    const value = rate || speed(beta, lang, true);
    const big = fitting(value, f * 1.4, 600);
    let y = pad + big;
    words(ctx, value, pad, y, { size: big, weight: 600, color: warp ? GOLD : IVORY, align: "left", min: pad, max });
    y += f * 1.45;
    if (clocks) {
      const labels = lang === "vi" ? ["Tàu", "Trái Đất"] : ["Aboard", "Earth"];
      const times = [clocks.ship, clocks.earth].map(t => clock(t, lang));
      const rows = labels.map((name, i) => name + " " + times[i]);
      ctx.font = font(f);
      const step = Math.min(f * 1.25, (h - 4 - y) / 3);
      const split = rows.some(line => ctx.measureText(line).width > max - pad) && step >= f;
      for (let i = 0; i < 2; i++) {
        if (split) {
          words(ctx, labels[i], pad, y, { size: f, color: MUTED, align: "left", min: pad, max });
          y += step;
        }
        const text = split ? times[i] : rows[i];
        if (y <= h - 3) words(ctx, text, pad, y, { size: fitting(text, f, 400), min: pad, max, align: "left" });
        y += split ? step : f * 1.25;
      }
    }
    if (pace > 1 && y <= h - 3) words(ctx, "×" + Math.round(pace).toLocaleString(lang === "vi" ? "vi-VN" : "en-US"), pad, y, { size: f, color: GOLD, align: "left", min: pad, max });
    ctx.restore();
    return;
  }
  let y = pad + f * .8;
  words(ctx, lang === "vi" ? "Vận tốc" : "Speed", pad, y, { size: f, color: MUTED, align: "left", min: pad, max });
  y += f * 2;
  ctx.font = font(f * 1.6, 600);
  for (const line of wrap(ctx, rate || speed(beta, lang), w - 2 * pad)) {
    words(ctx, line, pad, y, { size: f * 1.6, weight: 600, color: warp ? GOLD : IVORY, align: "left", min: pad, max });
    y += f * 1.8;
  }
  // The share of the speed of light, as a bar that fills towards a line it never reaches.
  const bar = y - f * .9;
  ctx.fillStyle = "#1a2a36"; ctx.fillRect(pad, bar, w - 2 * pad, Math.max(3, f * .25));
  ctx.fillStyle = GOLD; ctx.fillRect(pad, bar, (w - 2 * pad) * Math.min(1, beta), Math.max(3, f * .25));
  if (clocks) {
    y += f * .9;
    for (const [name, value] of [[lang === "vi" ? "Trên tàu" : "Aboard", clocks.ship], [lang === "vi" ? "Trái Đất" : "On Earth", clocks.earth]]) {
      words(ctx, name, pad, y, { size: f, color: MUTED, align: "left", min: pad, max });
      y += f * 1.35;
      const text = clock(value, lang);
      words(ctx, text, pad, y, { size: fitting(text, f * 1.25, 600), weight: 600, align: "left", min: pad, max });
      y += f * 1.55;
    }
  }
  if (pace > 1) {
    ctx.font = font(f);
    let ly = h - pad;
    for (const line of wrap(ctx, paceText(pace, lang), w - 2 * pad).reverse()) {
      words(ctx, line, pad, ly, { size: f, color: GOLD, align: "left", min: pad, max });
      ly -= f * 1.25;
    }
  }
  ctx.restore();
}

// Right: the goal, its picture, how far, and which way the ship is turned.
export function drawGoal(ctx, w, h, { to, distance, height, attitude }, { lang = "vi", images } = {}) {
  const f = Math.max(12, Math.min(h * .085, w * .06)), pad = f * .8, max = w - pad;
  ctx.save();
  const range = height ?? (distance === undefined ? "" : measure(distance, lang));
  if (h < 170) {   // a small screen: the name, the picture, how far
    ctx.font = font(f, 600);
    const name = wrap(ctx, to.name[lang], w - 2 * pad);
    name.forEach((line, i) => words(ctx, line, pad, pad + f * (1 + 1.2 * i), { size: f, weight: 600, color: GOLD, align: "left", min: pad, max }));
    // How far, whole: the unit goes under the number where the screen is too narrow for both.
    ctx.font = font(f);
    let far = range ? [range] : [];
    if (far.length && ctx.measureText(far[0]).width > w - 2 * pad) far = far[0].replace(" ", "\n").split("\n");
    const r = Math.max(8, Math.min(w - 2 * pad, h - f * (2.2 + 1.2 * far.length + 1.2 * name.length)) / 2), cy = pad + f * (.4 + 1.2 * name.length) + r;
    const picture = images?.(to, Math.round(r * 2));
    if (picture) ctx.drawImage(picture, w / 2 - r, cy - r, r * 2, r * 2);
    else disc(ctx, w / 2, cy, r * .5, "#20303c", MUTED, 1);
    far.forEach((line, i) => words(ctx, line, w / 2, h - pad * .6 - f * 1.2 * (far.length - 1 - i), { size: f, min: pad, max }));
    ctx.restore();
    return;
  }
  words(ctx, to.name[lang], pad, pad + f, { size: f * 1.25, weight: 600, color: GOLD, align: "left", min: pad, max });
  const r = Math.max(10, Math.min(w - 2 * pad, h - f * 6.6) / 2), cx = w / 2, cy = pad + f * 1.9 + r;
  const picture = images?.(to, Math.round(r * 2));
  if (picture) ctx.drawImage(picture, cx - r, cy - r, r * 2, r * 2);
  else disc(ctx, cx, cy, r * .5, "#20303c", MUTED, 1);
  if (range) words(ctx, range, cx, h - pad - f * 1.5, { size: f * 1.1, weight: 600, min: pad, max });
  if (attitude) words(ctx, attitude, cx, h - pad, { size: f, color: MUTED, min: pad, max });
  ctx.restore();
}

// ---------------------------------------------------------------- the goal as it looks

const COLOUR = { Mercury: "#8c8880", Venus: "#d8c79a", Moon: "#8a8782", Mars: "#a5643f", Jupiter: "#b6a48a", Saturn: "#c9b48a",
  Uranus: "#9fc9cf", Neptune: "#4f74c4", Pluto: "#b7a48d", earth: "#2a4a6e", Io: "#b9a457", Europa: "#b3aea2", Ganymede: "#8d857a",
  Callisto: "#5c574f", Titan: "#b4823f", Enceladus: "#d9dcdf", Triton: "#aab0a2", Charon: "#8a847c", Ceres: "#7d7b76" };
const STAR = { O: "#a9c0ff", B: "#bcd0ff", A: "#dbe5ff", F: "#f8f6ff", G: "#fff1dc", K: "#ffd9a8", M: "#ffbe86", D: "#dfe8ff", s: "#ffc890" };
const MAPPED = new Set(["LMC", "NGC292", "M31", "M33", "M51", "M81", "M101", "M74", "M83"]);   // data/gal-*.webp
// The north pole of Saturn, RA 40.589°, Dec 83.537° (IAU Working Group on Cartographic Coordinates, 2015).
const SATURN_POLE = { ra: 40.589 * Math.PI / 180, dec: 83.537 * Math.PI / 180 };
const canvasOf = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });

/* A small true picture of a place as the ship would see it: a planet or a moon from its map, lit from where the Sun
   really is; a nebula or a galaxy from its picture, a galaxy tilted as it lies; a star in its colour. Where there is
   no picture, a disc of the right colour. Returns (place, size in pixels) → canvas, or null while loading. */
export function pictures(ship, onload = () => {}) {
  const images = new Map(), drawn = new Map();
  const load = url => {
    let entry = images.get(url);
    if (!entry) {
      entry = { img: new Image(), ready: false, failed: false, pixels: null };
      entry.img.onload = () => { entry.ready = true; onload(); };
      entry.img.onerror = () => { entry.failed = true; onload(); };
      entry.img.src = url;
      images.set(url, entry);
    }
    return entry;
  };
  // Sun direction and view, in the viewer's axes: x right, y up, z towards the viewer.
  const basis = place => {
    const v = place.pos.clone().sub(ship.position).normalize();
    const up = place.pos.clone().set(0, 1, 0).applyQuaternion(ship.orientation);
    let right = v.clone().cross(up);
    if (right.lengthSq() < 1e-6) right = v.clone().cross(up.set(1, 0, 0));
    right.normalize();
    return { v, right, up: right.clone().cross(v).normalize() };
  };
  const globe = (place, size, entry, ring) => {
    const sun = ship.list.find(p => p.id === "Sun"), { v, right, up } = basis(place);
    const s = sun ? sun.pos.clone().sub(place.pos).normalize() : v.clone().negate();
    const light = [s.dot(right), s.dot(up), -s.dot(v)];
    const key = [place.id, size, ...light.map(n => Math.round(n * 8))].join(":");
    let out = drawn.get(key);
    if (out) return out;
    if (!entry.pixels) {
      const c = canvasOf(512, 256), g = c.getContext("2d", { willReadFrequently: true });
      g.drawImage(entry.img, 0, 0, 512, 256);
      entry.pixels = g.getImageData(0, 0, 512, 256).data;
    }
    out = canvasOf(size, size);
    const g = out.getContext("2d"), pic = g.createImageData(size, size), data = entry.pixels;
    const r = size / 2 * (ring ? .5 : .98), mid = (size - 1) / 2;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const nx = (x - mid) / r, ny = (mid - y) / r, q = nx * nx + ny * ny;
      const edge = Math.min(1, Math.max(0, (1 - Math.sqrt(q)) * r + .5));
      if (!edge) continue;
      const nz = Math.sqrt(Math.max(0, 1 - q)), lat = Math.asin(Math.max(-1, Math.min(1, ny))), lon = Math.atan2(nx, nz);
      const u = Math.floor(((lon / (2 * Math.PI) + 1.5) % 1) * 511), w = Math.min(255, Math.floor((.5 - lat / Math.PI) * 255));
      const i = (w * 512 + u) * 4, o = (y * size + x) * 4;
      // Lit side from the Sun, a soft terminator, a little darkening at the limb; the night side is not quite black.
      const day = Math.max(0, nx * light[0] + ny * light[1] + nz * light[2]);
      const k = .05 + 1.1 * Math.pow(day, .8) * (.72 + .28 * nz);
      for (let j = 0; j < 3; j++) pic.data[o + j] = Math.min(255, data[i + j] * k);
      pic.data[o + 3] = 255 * edge;
    }
    g.putImageData(pic, 0, 0);
    if (ring) {   // Saturn's rings, seen as they lie: in front below the middle, behind above it
      const { ra, dec } = SATURN_POLE;
      const axis = equatorial(Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)), tilt = Math.abs(axis.dot(v));
      const lean = Math.atan2(axis.dot(right), axis.dot(up));
      g.save(); g.translate(size / 2, size / 2); g.rotate(lean);
      for (const [k, width, color] of [[1.62, .34, "#cbb994cc"], [2.0, .22, "#b7a684aa"]]) {
        g.strokeStyle = color; g.lineWidth = r * width;
        g.beginPath(); g.ellipse(0, 0, r * k, Math.max(.6, r * k * tilt), 0, 0, Math.PI); g.stroke();
        g.globalCompositeOperation = "destination-over";
        g.beginPath(); g.ellipse(0, 0, r * k, Math.max(.6, r * k * tilt), 0, Math.PI, Math.PI * 2); g.stroke();
        g.globalCompositeOperation = "source-over";
      }
      g.restore();
    }
    drawn.set(key, out);
    if (drawn.size > 40) drawn.delete(drawn.keys().next().value);
    return out;
  };
  const glow = (place, size, colour, core) => {
    const key = [place.id, size].join(":");
    let out = drawn.get(key);
    if (out) return out;
    out = canvasOf(size, size);
    const g = out.getContext("2d"), c = size / 2, grad = g.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0, "#fffaf2"); grad.addColorStop(core, colour); grad.addColorStop(core + .12, colour + "55"); grad.addColorStop(1, colour + "00");
    g.fillStyle = grad; g.fillRect(0, 0, size, size);
    drawn.set(key, out);
    return out;
  };
  const photo = (place, size, entry, frame) => {
    const { v, right, up } = frame ? basis(place) : {};
    const key = [place.id, size].join(":");
    let out = drawn.get(key);
    if (out) return out;
    out = canvasOf(size, size);
    const g = out.getContext("2d");
    g.translate(size / 2, size / 2);
    if (frame) {
      const n = place.pos.clone().set(...frame.normal), major = place.pos.clone().set(...frame.major);
      g.rotate(-Math.atan2(major.dot(up), major.dot(right)));
      g.scale(1, Math.max(.16, Math.abs(n.dot(v))));
    }
    g.drawImage(entry.img, -size / 2, -size / 2, size, size);
    g.globalCompositeOperation = "destination-in";
    const soft = g.createRadialGradient(0, 0, size * .3, 0, 0, size * .5);
    soft.addColorStop(0, "#000"); soft.addColorStop(1, "#0000");
    g.fillStyle = soft; g.fillRect(-size / 2, -size / 2, size, size);
    drawn.set(key, out);
    return out;
  };
  return (place, size = 64) => {
    size = Math.max(16, Math.min(192, Math.round(size)));
    if (place.type === "sun") return glow(place, size, "#ffdfae", .42);
    if (place.type === "star") return glow(place, size, STAR[String(place.spectrum || "G")[0]] || "#fff1dc", .2);
    const url = place.id === "earth" ? "./assets/planets/earth_day_2k.webp" : place.map;
    if (url && place.id !== "Uranus") {
      const entry = load(url);
      if (entry.ready) return globe(place, size, entry, place.id === "Saturn");
      if (!entry.failed) return null;
    }
    if (place.type === "galaxy") {
      const name = place.catId || place.id;
      if (MAPPED.has(name)) {
        const entry = load("./assets/starflight/data/gal-" + name + ".webp");
        if (entry.ready) return photo(place, size, entry, galaxyFrame({ pos: place.pos, name, id: place.id }));
        if (!entry.failed) return null;
      }
    }
    if (place.type === "gas") {
      const entry = load("./assets/dso/" + place.id + "-s.webp");
      if (entry.ready) return photo(place, size, entry);
      if (!entry.failed) return null;
    }
    const colour = COLOUR[place.id] || (place.type === "hole" ? "#d9a066" : "#c9d4ea");
    return glow(place, size, colour, place.type === "planet" || place.type === "earth" ? .4 : .16);
  };
}
