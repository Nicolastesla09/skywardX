/* SkyCosmicNarration (SKY-137): what is read aloud at each moment of SkyCosmos.EPOCHS, and the small controller that reads it.
   Written for the ear: no superscripts, powers or bare symbols; decimals are spelled with "phẩy" in Vietnamese so the
   recorder (tools/gen-guide-audio.mjs) and the device voice say the same thing. No fact goes beyond the epoch's own
   description and source; untested theory is called a hypothesis, rough dates an estimate. The subtitle on screen stays
   the epoch's description. Pure data + injectable timers: module.exports under node, window.SkyCosmicNarration. */
(function (global) {
  "use strict";
  const INTRO = {
    vi: ["Big Bang không phải là một vụ nổ giữa khoảng không trống rỗng.", "Đó là bản thân không gian giãn ra, ở khắp nơi cùng một lúc."],
    en: ["The Big Bang was not an explosion into empty space.", "It was space itself stretching, everywhere at once."],
  };
  const T = (vi, en) => ({ vi, en });
  const TEXT = {
    planck: T(["Mọi chuyện bắt đầu từ kỷ Planck, nóng đến mức các lực của tự nhiên còn là một.", "Vật lý ngày nay chưa tả được khoảnh khắc ấy, nên những gì ta nói về nó mới chỉ là giả thuyết."],
      ["First comes the Planck era, so hot that all the forces of nature were still one.", "Today's physics cannot describe it, so anything said about it is still a hypothesis."]),
    inflation: T(["Theo giả thuyết lạm phát, chỉ trong một phần cực nhỏ của một giây, không gian đã phình ra nhanh khủng khiếp.", "Những gợn lượng tử bé xíu khi ấy trở thành mầm mống của mọi thiên hà.", "Có điều, chuyện này vẫn chưa được kiểm chứng trực tiếp."],
      ["By the inflation hypothesis, space swelled enormously in a tiny fraction of a second.", "Minute quantum ripples became the seeds of every galaxy.", "It has not been directly confirmed."]),
    electroweak: T(["Ở chừng một triệu tỷ độ, lực điện từ và lực yếu tách làm hai, còn các hạt bắt đầu có khối lượng.", "Ngày nay, máy gia tốc lớn ở châu Âu đã đạt tới mức năng lượng ấy."],
      ["At about a million billion degrees, electromagnetism and the weak force parted, and particles gained mass.", "The Large Hadron Collider reaches these energies."]),
    hadrons: T(["Vũ trụ nguội dần, còn khoảng hai nghìn tỷ độ.", "Các hạt quark bị nhốt chặt bên trong proton và neutron."],
      ["The universe cooled to about two thousand billion degrees.", "Quarks were locked away inside protons and neutrons."]),
    neutrinos: T(["Mới một giây trôi qua, các hạt neutrino đã thôi va chạm và bay đi tự do.", "Người ta tin rằng chúng vẫn còn quanh đây, dù chưa ai đo được trực tiếp."],
      ["After one second, neutrinos stopped colliding and flew free.", "They are thought to be around still, though not yet detected directly."]),
    bbn: T(["Chỉ trong vài phút đầu, proton và neutron kết thành những hạt nhân đầu tiên, chủ yếu là hydro và heli.", "Lượng đo được ngày nay khớp với những gì lý thuyết tính ra."],
      ["In the first few minutes, protons and neutrons joined into nuclei, mostly hydrogen and helium.", "The amounts measured today match the theory."]),
    equality: T(["Từ đây, tính về khối lượng, vật chất đã nhiều hơn ánh sáng, và phần lớn trong đó là vật chất tối.", "Những vùng đặc hơn bắt đầu co lại nhanh hơn."],
      ["From now on matter, mostly dark matter, outweighed light.", "The dense regions began to collapse faster."]),
    cmb: T(["Khoảng ba trăm tám mươi nghìn năm sau Big Bang, các electron về với hạt nhân, và vũ trụ trở nên trong suốt.", "Ánh sáng từ thuở ấy đến hôm nay vẫn còn tới được chúng ta."],
      ["About three hundred and eighty thousand years after the Big Bang, electrons joined nuclei and the universe turned clear.", "The light from that moment still reaches us today."]),
    darkages: T(["Rồi đến thời kỳ tối, khi chưa có lấy một ngôi sao.", "Trong bóng tối, khí hydro và heli lặng lẽ tụ về theo tấm lưới vật chất tối."],
      ["Then came the dark ages, before there was any star.", "In the dark, hydrogen and helium quietly gathered along the web of dark matter."]),
    firststars: T(["Khi vũ trụ được chừng một đến hai trăm triệu năm tuổi, người ta ước tính những ngôi sao đầu tiên đã bừng sáng.", "Đó là những ngôi sao khổng lồ chỉ gồm hydro và heli, đến giờ vẫn chưa ai quan sát được trực tiếp."],
      ["The first stars lit up, we estimate, when the universe was one to two hundred million years old.", "They were giants of pure hydrogen and helium, and none has been seen directly."]),
    firstgalaxy: T(["Giờ là thời của thiên hà xa nhất mà con người đã xác nhận được.", "Kính James Webb bắt gặp nó đã sáng rực khi vũ trụ mới chừng hai trăm tám mươi triệu năm tuổi."],
      ["This is the time of the farthest galaxy confirmed so far.", "The James Webb telescope saw it already shining when the universe was about two hundred and eighty million years old."]),
    milkyway: T(["Ngân Hà của chúng ta bắt đầu thành hình.", "Người ta ước tính những ngôi sao già nhất trong đĩa dày của nó đã ra đời từ khoảng mười ba tỷ năm trước."],
      ["Our own Milky Way began to take shape.", "We estimate the oldest stars of its thick disc were born about thirteen billion years ago."]),
    reionization: T(["Ánh tử ngoại từ các sao và thiên hà lại ion hóa lớp khí nằm giữa các thiên hà.", "Người ta ước tính từ lúc ấy, ánh sáng mắt thường đã có thể đi xuyên vũ trụ."],
      ["Ultraviolet light from stars and galaxies ionised the gas between galaxies again.", "We estimate that from about this time, visible light could travel clear across space."]),
    noon: T(["Đây là lúc vũ trụ sinh sao rộ nhất.", "Sao mới chào đời nhiều gấp chừng mười lần ngày nay."],
      ["This was cosmic noon.", "New stars were born about ten times as fast as today."]),
    accel: T(["Năng lượng tối bắt đầu thắng sức hút của vật chất.", "Các thiên hà xa lùi ra mỗi lúc một nhanh."],
      ["Dark energy began to beat the pull of matter.", "Distant galaxies started receding ever faster."]),
    sun: T(["Trong Ngân Hà, một đám mây khí co lại, và Mặt Trời bừng sáng.", "Quanh nó là một đĩa khí bụi, nơi các hành tinh sẽ ra đời."],
      ["A cloud of gas in the Milky Way collapsed, and the Sun lit up.", "Around it spun a disc of gas and dust where the planets would form."]),
    earth: T(["Trái Đất lớn dần lên từ những mảnh đá.", "Người ta ước tính một thiên thể cỡ Sao Hỏa đã đâm vào nó, và cú va chạm ấy đã làm văng ra vật chất kết thành Mặt Trăng."],
      ["Earth grew from rocky debris.", "We estimate that a body the size of Mars struck it, throwing out the material that became the Moon."]),
    life: T(["Sự sống để lại những dấu vết đầu tiên, là vi khuẩn trong những lớp đá rất cổ.", "Chuyện ấy xảy ra khi nào thì mới chỉ ước tính được, và người ta vẫn còn tranh luận."],
      ["Life left its first traces, microbes preserved in very old rocks.", "The date is only an estimate and is still debated."]),
    lambda: T(["Giờ thì năng lượng tối đã vượt qua vật chất.", "Từ đây, chính nó định đoạt tương lai của vũ trụ."],
      ["Dark energy now outweighed matter.", "From here on, it decides the future of the universe."]),
    oxygen: T(["Nhờ vi khuẩn lam quang hợp, oxy tích dần trong bầu khí quyển Trái Đất.", "Thời điểm này cũng chỉ là con số ước tính."],
      ["Photosynthesising bacteria slowly filled Earth's air with oxygen.", "The date is an estimate."]),
    cambrian: T(["Rồi kỷ Cambri mở ra.", "Chỉ trong vài chục triệu năm, các loài động vật trở nên phong phú hẳn lên."],
      ["The Cambrian period opened.", "Within a few tens of millions of years, animal life burst into variety."]),
    dinos: T(["Một thiên thạch lao xuống Chicxulub, khép lại thời của khủng long.", "Sau đó đến lượt thú có vú lên ngôi."],
      ["An asteroid struck at Chicxulub and closed the age of the dinosaurs.", "Mammals took over."]),
    humans: T(["Và con người xuất hiện ở châu Phi.", "Đó là chuyện của khoảng ba trăm nghìn năm trước, theo những gì ta ước tính được."],
      ["Humans appeared in Africa.", "We estimate that was about three hundred thousand years ago."]),
    now: T(["Và đây là hôm nay, gần mười bốn tỷ năm sau Big Bang.", "Bạn đang ở đây."],
      ["This is today, nearly fourteen billion years after the Big Bang.", "You are here."]),
    oceans: T(["Nhìn về phía trước, Mặt Trời sẽ sáng dần lên và các đại dương sẽ bốc hơi.", "Người ta ước tính chuyện ấy sẽ đến sau khoảng một tỷ năm hoặc lâu hơn."],
      ["Looking ahead, the Sun will brighten and the oceans will boil away.", "We estimate that comes in a billion years or a little more."]),
    andromeda: T(["Thiên hà Andromeda đang tiến lại gần chúng ta.", "Các mô phỏng ước tính khả năng hai thiên hà nhập làm một trong mười tỷ năm tới chỉ vào khoảng năm mươi phần trăm."],
      ["The Andromeda galaxy is coming closer.", "Simulations estimate only about an even chance that the two galaxies merge within ten billion years."]),
    subgiant: T(["Các nhà khoa học ước tính chừng năm tỷ năm nữa, lõi Mặt Trời sẽ cạn hydro.", "Khi đó, Mặt Trời phình to và đỏ dần."],
      ["Scientists estimate that in about five billion years the Sun's core will run out of hydrogen.", "It will swell and redden."]),
    redgiant: T(["Mặt Trời hóa thành sao khổng lồ đỏ, sáng gấp hàng nghìn lần bây giờ.", "Nó sẽ nuốt Sao Thủy, Sao Kim, và rất có thể cả Trái Đất."],
      ["The Sun becomes a red giant, thousands of times brighter than today.", "It swallows Mercury, Venus and very likely Earth."]),
    whitedwarf: T(["Rồi Mặt Trời trút bỏ lớp vỏ thành một tinh vân rực sáng.", "Người ta ước tính thứ còn lại là một sao lùn trắng cỡ Trái Đất, cứ nguội dần mãi."],
      ["The Sun sheds its outer layers as a glowing nebula.", "We estimate that what remains is a white dwarf the size of Earth, cooling forever."]),
    laststars: T(["Rất lâu, rất lâu về sau, người ta ước tính rằng ngay cả những ngôi sao cuối cùng cũng sẽ tắt.", "Khi ấy vũ trụ chỉ còn sao lùn trắng nguội lạnh, sao neutron và hố đen."],
      ["Very, very far ahead, we estimate even the last stars will go out.", "Only cold white dwarfs, neutron stars and black holes will remain."]),
  };
  const L = (lang) => (lang === "en" ? "en" : "vi");
  const intro = (lang) => INTRO[L(lang)].slice();
  const sentences = (id, lang) => (TEXT[id] ? TEXT[id][L(lang)].slice() : []);
  /* what to read on arriving at an epoch; the opening line goes before the first one */
  const script = (id, lang, withIntro) => (withIntro ? intro(lang) : []).concat(sentences(id, lang));
  function allSentences() {
    const out = [];
    for (const lang of ["vi", "en"]) {
      for (const text of INTRO[lang]) out.push({ lang, text });
      for (const id in TEXT) for (const text of TEXT[id][lang]) out.push({ lang, text });
    }
    return out;
  }

  /* One narrator per modal. player = a SkyStory.createPlayer(...). show() is safe to call every frame: it acts only when
     the epoch or language changes. jump:true (slider, previous/next) cuts the old sentence and waits 400 ms. */
  function createNarrator(o) {
    const P = o.player, st = o.setTimeout || ((f, ms) => setTimeout(f, ms)), ct = o.clearTimeout || ((h) => clearTimeout(h));
    let key = "", timer = null, introSaid = false;
    const clear = () => { if (timer != null) { ct(timer); timer = null; } };
    const say = (id, lang) => {
      const first = !introSaid && id === "planck";
      if (first) introSaid = true;
      P.play(script(id, lang, first), { lang, key: "cosmos:" + id });
    };
    return {
      show(id, lang, opts) {
        const k = id + ":" + L(lang);
        if (k === key) return;
        key = k; clear();
        if (opts && opts.jump) {
          P.stop("jump");
          timer = st(() => { timer = null; say(id, L(lang)); }, 400);
        } else say(id, L(lang));
      },
      /* true while waiting or speaking: the automatic play holds at this epoch */
      busy: () => timer != null || (P.state !== "idle" && P.state !== "paused"),
      stop() { clear(); key = ""; if (P.state !== "idle") P.stop("cosmos"); },
      reset() { this.stop(); introSaid = false; },
    };
  }

  const api = { TEXT, INTRO, intro, sentences, script, allSentences, createNarrator };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.SkyCosmicNarration = api;
})(typeof window !== "undefined" ? window : globalThis);
