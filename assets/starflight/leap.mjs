// SKY-245. The card behind the guard of the jump key: the goal, three places to go, and anywhere else through the
// chart. One press chooses, one press jumps. The jump is fiction and says so.
import { measure } from "./map.mjs";
import { passage } from "./mission.mjs";

const $ = id => document.getElementById(id);
// One of each kind of sight: a world, a star, something deep. The first of each that is in range and not here.
const SIGHTS = [["Saturn", "Jupiter", "Mars", "Moon"], ["Proxima Centauri", "Sirius"], ["M42", "M31", "M45", "M57"]];
const near = (ship, place) => ship.position.distanceTo(place.pos) <= place.unit * 40;

// The places the card offers: the goal first (if it is somewhere else), then three others.
export function offers(ship) {
  const by = id => ship.list.find(p => p.id === id);
  const goal = ship.course?.target || ship.target;
  const out = [];
  if (goal && !near(ship, goal)) out.push({ place: goal, goal: true });
  const fits = p => p && !near(ship, p) && !out.some(o => o.place === p) && passage(ship.position.distanceTo(p.pos), ship.craft).allowed;
  for (const kind of SIGHTS) {
    const place = kind.map(by).find(fits);
    if (place) out.push({ place });
  }
  // A small ship reaches no deep sight: the gaps are filled with more worlds.
  for (const id of SIGHTS[0].concat(SIGHTS[1])) {
    if (out.filter(o => !o.goal).length >= 3) break;
    if (fits(by(id))) out.push({ place: by(id) });
  }
  return out.map(o => ({ ...o, distance: ship.position.distanceTo(o.place.pos),
    allowed: passage(ship.position.distanceTo(o.place.pos), ship.craft).allowed }));
}

export function leapCard(ship, lang, { jump, anywhere }) {
  const t = (vi, en) => lang === "vi" ? vi : en;
  const dialog = $("leapCard");
  let choices = [], chosen = null;
  $("leapTitle").textContent = t("Bước nhảy", "Jump");
  $("leapLabel").textContent = t("Giả tưởng: không có vật lý nào đã biết cho phép nhảy tức thời.", "Fiction: no known physics allows an instant jump.");
  $("leapAny").textContent = t("Nơi bất kỳ…", "Anywhere…");
  $("leapGo").textContent = t("Nhảy", "Jump");
  function note() {
    const c = ship.course;
    const words = !chosen ? "" : !chosen.allowed ? t("Ngoài tầm nhảy của " + ship.craft.name + ". Chọn tàu lớn hơn trong Bản đồ.",
        "Beyond the range of " + ship.craft.name + ". Choose a larger ship on the chart.")
      : !c ? "" : chosen.place === c.target ? t("Đoạn đường còn lại sẽ được bỏ qua.", "The rest of the road will be skipped.")
      : t("Chuyến đang đi tới " + c.target.name.vi + " sẽ dừng.", "The voyage to " + c.target.name.en + " will stop.");
    $("leapNote").textContent = words;
    $("leapGo").disabled = !chosen?.allowed;
  }
  $("leapGo").onclick = () => {
    if (!chosen?.allowed) return;
    const place = chosen.place;
    dialog.close("jump");
    jump(place);
  };
  $("leapAny").onclick = () => { dialog.close("chart"); anywhere(chosen?.place); };
  return {
    get open() { return dialog.open; },
    show() {
      choices = offers(ship);
      chosen = choices.find(c => c.allowed) || choices[0] || null;
      $("leapPlaces").replaceChildren(...choices.map((c, i) => {
        const row = document.createElement("label"), input = document.createElement("input"), name = document.createElement("span"), far = document.createElement("small");
        input.type = "radio"; input.name = "leap"; input.value = c.place.id; input.checked = c === chosen;
        input.onchange = () => { chosen = c; note(); };
        name.textContent = c.place.name[lang];
        far.textContent = (c.goal ? t("đích hiện tại · ", "current goal · ") : "") + measure(c.distance, lang);
        row.append(input, name, far);
        return row;
      }));
      $("leapPlaces").setAttribute("aria-label", t("Nhảy tới đâu", "Where to jump"));
      note();
      dialog.showModal();
      $("leapGo").focus();
    }
  };
}
