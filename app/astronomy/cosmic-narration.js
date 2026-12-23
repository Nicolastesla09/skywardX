/* SkyCosmicNarration (SKY-137): what is read aloud at each moment of SkyCosmos.EPOCHS, and the small controller that reads it.
   Written for the ear: no superscripts, powers or bare symbols; decimals are spelled with "phẩy" in Vietnamese so the
   recorder (tools/gen-guide-audio.mjs) and the device voice say the same thing. No fact goes beyond the epoch's own
   description and source; untested theory is called a hypothesis, rough dates an estimate. The subtitle on screen stays
   the epoch's description. Pure data + injectable timers: module.exports under node, window.SkyCosmicNarration. */
(function (global) {
  "use strict";
  const INTRO = {
    vi: ["Big Bang không phải là một vụ nổ giữa khoảng không trống rỗng.", "Đó là chính không gian giãn ra, ở khắp mọi nơi cùng một lúc."],
    en: ["The Big Bang was not an explosion into empty space.", "It was space itself stretching, everywhere at once."],
  };
  const T = (vi, en) => ({ vi, en });
  const TEXT = {
    planck: T(["Khởi đầu là kỷ Planck, nóng tới mức mọi lực của tự nhiên còn hợp làm một.", "Vật lý hôm nay chưa mô tả được lúc này, nên mọi điều về nó mới chỉ là giả thuyết."],
      ["First comes the Planck era, so hot that all the forces of nature were still one.", "Today's physics cannot describe it, so anything said about it is still a hypothesis."]),
    inflation: T(["Theo giả thuyết lạm phát, không gian phình ra nhanh khủng khiếp chỉ trong một phần cực nhỏ của một giây.", "Những gợn lượng tử bé xíu trở thành mầm của mọi thiên hà.", "Điều này chưa được kiểm chứng trực tiếp."],
      ["By the inflation hypothesis, space swelled enormously in a tiny fraction of a second.", "Minute quantum ripples became the seeds of every galaxy.", "It has not been directly confirmed."]),
    electroweak: T(["Ở khoảng một triệu tỷ độ, lực điện từ và lực yếu tách khỏi nhau, còn các hạt nhận được khối lượng.", "Máy gia tốc lớn ở châu Âu đã đạt tới mức năng lượng này."],
      ["At about a million billion degrees, electromagnetism and the weak force parted, and particles gained mass.", "The Large Hadron Collider reaches these energies."]),
    hadrons: T(["Vũ trụ nguội xuống còn khoảng hai nghìn tỷ độ.", "Các hạt quark bị nhốt lại, tạo thành proton và neutron."],
      ["The universe cooled to about two thousand billion degrees.", "Quarks were locked away inside protons and neutrons."]),
    neutrinos: T(["Sau một giây, các hạt neutrino ngừng va chạm và bay tự do.", "Người ta cho rằng hôm nay chúng vẫn còn đó, nhưng chưa đo được trực tiếp."],
      ["After one second, neutrinos stopped colliding and flew free.", "They are thought to be around still, though not yet detected directly."]),
    bbn: T(["Trong vài phút đầu, proton và neutron kết lại thành hạt nhân, chủ yếu là hydro và heli.", "Tỷ lệ đo được hôm nay khớp với lý thuyết."],
      ["In the first few minutes, protons and neutrons joined into nuclei, mostly hydrogen and helium.", "The amounts measured today match the theory."]),
    equality: T(["Từ đây, vật chất, phần lớn là vật chất tối, trở nên nặng ký hơn ánh sáng.", "Những vùng đậm đặc bắt đầu co lại nhanh hơn."],
      ["From now on matter, mostly dark matter, outweighed light.", "The dense regions began to collapse faster."]),
    cmb: T(["Khoảng ba trăm tám mươi nghìn năm sau Big Bang, electron gắn vào hạt nhân và vũ trụ trở nên trong suốt.", "Ánh sáng từ lúc ấy vẫn còn tới được chúng ta hôm nay."],
      ["About three hundred and eighty thousand years after the Big Bang, electrons joined nuclei and the universe turned clear.", "The light from that moment still reaches us today."]),
    darkages: T(["Rồi đến thời kỳ tối, khi chưa có ngôi sao nào.", "Trong bóng tối, khí hydro và heli lặng lẽ tụ lại theo mạng vật chất tối."],
      ["Then came the dark ages, before there was any star.", "In the dark, hydrogen and helium quietly gathered along the web of dark matter."]),
    firststars: T(["Những ngôi sao đầu tiên bừng sáng, vào khoảng một đến hai trăm triệu năm, theo ước tính.", "Chúng khổng lồ, chỉ có hydro và heli, và chưa ai quan sát được trực tiếp."],
      ["The first stars lit up at around one to two hundred million years, by estimate.", "They were giants of pure hydrogen and helium, and none has been seen directly."]),
    firstgalaxy: T(["Đây là thời của thiên hà xa nhất đã được xác nhận.", "Kính James Webb thấy nó đã sáng rực khi vũ trụ mới khoảng hai trăm tám mươi triệu năm tuổi."],
      ["This is the time of the farthest galaxy confirmed so far.", "The James Webb telescope saw it already shining when the universe was about two hundred and eighty million years old."]),
    milkyway: T(["Ngân Hà của chúng ta bắt đầu thành hình.", "Theo ước tính, những ngôi sao già nhất trong đĩa dày ra đời cách đây khoảng mười ba tỷ năm."],
      ["Our own Milky Way began to take shape.", "By estimate, the oldest stars of its thick disc were born about thirteen billion years ago."]),
    reionization: T(["Ánh sáng tử ngoại của sao và thiên hà đã ion hóa lại khí giữa các thiên hà.", "Theo ước tính, từ lúc này vũ trụ trong suốt với ánh sáng nhìn thấy."],
      ["Ultraviolet light from stars and galaxies ionised the gas between galaxies again.", "By estimate, from here on space was clear to visible light."]),
    noon: T(["Đây là đỉnh sinh sao của vũ trụ.", "Sao mới ra đời nhiều gấp khoảng mười lần hôm nay."],
      ["This was cosmic noon.", "New stars were born about ten times as fast as today."]),
    accel: T(["Năng lượng tối bắt đầu thắng lực hút của vật chất.", "Các thiên hà xa lùi ra ngày càng nhanh."],
      ["Dark energy began to beat the pull of matter.", "Distant galaxies started receding ever faster."]),
    sun: T(["Một đám mây khí trong Ngân Hà co lại, và Mặt Trời bừng sáng.", "Quanh nó là đĩa bụi khí, nơi các hành tinh sẽ hình thành."],
      ["A cloud of gas in the Milky Way collapsed, and the Sun lit up.", "Around it spun a disc of gas and dust where the planets would form."]),
    earth: T(["Trái Đất lớn dần lên từ các mảnh đá.", "Theo ước tính, một vụ va chạm với thiên thể cỡ Sao Hỏa đã văng ra vật chất tạo nên Mặt Trăng."],
      ["Earth grew from rocky debris.", "By estimate, a collision with a body the size of Mars threw out the material that became the Moon."]),
    life: T(["Sự sống để lại những dấu vết đầu tiên, là các vi khuẩn trong đá rất cổ.", "Mốc thời gian chỉ là ước tính và vẫn còn đang tranh luận."],
      ["Life left its first traces, microbes preserved in very old rocks.", "The date is only an estimate and is still debated."]),
    lambda: T(["Năng lượng tối đã vượt qua vật chất.", "Từ đây, nó quyết định tương lai của vũ trụ."],
      ["Dark energy now outweighed matter.", "From here on, it decides the future of the universe."]),
    oxygen: T(["Vi khuẩn lam quang hợp, làm oxy tích dần trong khí quyển Trái Đất.", "Thời điểm này là con số ước tính."],
      ["Photosynthesising bacteria slowly filled Earth's air with oxygen.", "The date is an estimate."]),
    cambrian: T(["Kỷ Cambri mở ra.", "Chỉ trong vài chục triệu năm, động vật trở nên đa dạng hẳn lên."],
      ["The Cambrian period opened.", "Within a few tens of millions of years, animal life burst into variety."]),
    dinos: T(["Một thiên thạch lao xuống Chicxulub, khép lại thời của khủng long.", "Sau đó, thú có vú lên ngôi."],
      ["An asteroid struck at Chicxulub and closed the age of the dinosaurs.", "Mammals took over."]),
    humans: T(["Con người xuất hiện ở châu Phi.", "Theo ước tính, đó là khoảng ba trăm nghìn năm trước."],
      ["Humans appeared in Africa.", "By estimate, that was about three hundred thousand years ago."]),
    now: T(["Đây là hôm nay, gần mười bốn tỷ năm sau Big Bang.", "Bạn đang ở đây."],
      ["This is today, nearly fourteen billion years after the Big Bang.", "You are here."]),
    oceans: T(["Nhìn về tương lai, Mặt Trời sẽ sáng thêm và đại dương dần bốc hơi.", "Theo ước tính, chuyện đó xảy ra sau khoảng một tỷ năm hoặc hơn."],
      ["Looking ahead, the Sun will brighten and the oceans will boil away.", "By estimate, that happens in a billion years or a little more."]),
    andromeda: T(["Thiên hà Andromeda đang tiến lại gần chúng ta.", "Các mô phỏng ước tính chỉ có khoảng một nửa khả năng hai thiên hà hợp nhất trong mười tỷ năm tới."],
      ["The Andromeda galaxy is coming closer.", "Simulations estimate only about an even chance that the two galaxies merge within ten billion years."]),
    subgiant: T(["Theo ước tính, khoảng năm tỷ năm nữa, lõi Mặt Trời cạn hydro.", "Mặt Trời sẽ phình to và đỏ dần."],
      ["By estimate, in about five billion years the Sun's core runs out of hydrogen.", "It will swell and redden."]),
    redgiant: T(["Mặt Trời trở thành sao khổng lồ đỏ, sáng gấp hàng nghìn lần hôm nay.", "Nó nuốt Sao Thủy, Sao Kim, và rất có thể cả Trái Đất."],
      ["The Sun becomes a red giant, thousands of times brighter than today.", "It swallows Mercury, Venus and very likely Earth."]),
    whitedwarf: T(["Mặt Trời thổi bay lớp vỏ thành một tinh vân phát sáng.", "Theo ước tính, lõi còn lại là một sao lùn trắng cỡ Trái Đất, nguội dần mãi."],
      ["The Sun sheds its outer layers as a glowing nebula.", "By estimate, what is left is a white dwarf the size of Earth, cooling forever."]),
    laststars: T(["Rất, rất lâu sau, những ngôi sao cuối cùng cũng tắt, theo ước tính.", "Vũ trụ chỉ còn sao lùn trắng nguội, sao neutron và hố đen."],
      ["Very, very far ahead, by estimate, the last stars go out.", "Only cold white dwarfs, neutron stars and black holes remain."]),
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
