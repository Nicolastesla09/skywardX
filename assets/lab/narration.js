/* SKY-200: Bilingual VI/EN astronomy narration & subtle procedural ambient audio for lab.html.
   Pure SCRIPTS export under Node for unit tests; full speechSynthesis + reading-timer fallback in browser. */
(function (root) {
  "use strict";

  const SCRIPTS = {
    dyson: [
      {
        id: "sun",
        cam: "sun",
        dur: 9.5,
        vi: "Mặt Trời phát ra khoảng 3,83×10²⁶ oát nhờ phản ứng nhiệt hạch ở lõi 15 triệu độ. Các vòng từ trường phóng tia nhiệt và plasma siêu nóng ra không gian.",
        en: "The Sun radiates about 3.83×10²⁶ watts from core nuclear fusion at 15 million kelvin. Magnetic loops hurl superheated plasma flares and thermal radiation into space.",
      },
      {
        id: "dome",
        cam: "dome",
        dur: 10.5,
        vi: "Lấy cảm hứng từ Freeman Dyson (1960) và Kardashev (1964), vòm sắt thu nhiệt hấp thụ bức xạ này và hội tụ thành chùm năng lượng. Chỉ 0,00001% công suất Mặt Trời đã vượt mức tiêu thụ 20 TW của cả Trái Đất.",
        en: "Inspired by Freeman Dyson (1960) and Nikolai Kardashev (1964), a metallic geodesic collector dome captures escaping thermal rays into a focused beam. Even 0.00001% of solar output exceeds all of humanity's 20 TW power use.",
      },
      {
        id: "warp",
        cam: "wormhole",
        dur: 10.0,
        vi: "Theo Thuyết Tương đối rộng của Einstein (1915) và cầu Einstein–Rosen (1935), năng lượng và khối lượng bẻ cong không-thời gian. Sơ đồ nhúng cho thấy việc gấp không gian giúp nối hai vùng xa nhau qua một họng ngắn.",
        en: "In Einstein's General Relativity (1915) and the Einstein–Rosen bridge (1935), mass-energy curves spacetime. In an embedding diagram, folding space links two distant orbits through a short throat.",
      },
      {
        id: "wormhole",
        cam: "wormhole",
        dur: 11.5,
        vi: "Giả thuyết: lỗ giun Morris–Thorne (1988) là một miệng cầu ba chiều bẻ cong ánh sáng thành vành Einstein. Để giữ họng mở cần vật chất ngoại lai có mật độ năng lượng âm — thứ chưa từng được quan sát ở quy mô vĩ mô.",
        en: "Hypothesis: a Morris–Thorne traversable wormhole (1988) is a three-dimensional sphere bending light into an Einstein ring. Holding the throat open requires exotic matter with negative energy density, never observed at macroscopic scale.",
      },
      {
        id: "earth",
        cam: "earth",
        dur: 9.0,
        vi: "Chùm năng lượng đi vào miệng A, xuyên qua họng không gian cong mà không phải vượt 150 triệu km chân không, rồi thoát ra miệng B đến vòng thu trên quỹ đạo Trái Đất để phân phối an toàn.",
        en: "The focused beam enters Mouth A, traverses the warped throat without crossing 150 million kilometres of vacuum, emerges at Mouth B, and is captured safely by Earth's orbital collector ring.",
      },
    ],
    worm: [
      {
        id: "metric",
        cam: "portal",
        dur: 9.0,
        vi: "Giả thuyết Morris–Thorne mô tả đường hầm bằng mêtric ds² = −c²dt² + dℓ² + r(ℓ)²dΩ². Ở xa họng, bán kính r(ℓ) tiệm cận tuyến tính như không gian phẳng bình thường.",
        en: "The Morris–Thorne hypothesis describes a tunnel with metric ds² = −c²dt² + dℓ² + r(ℓ)²dΩ². Far from the throat, r(ℓ) grows linearly like ordinary flat space.",
      },
      {
        id: "sphere",
        cam: "portal",
        dur: 9.5,
        vi: "Không giống đĩa tròn phẳng trong phim cũ, miệng lỗ giun trong không gian 3D là một quả cầu. Ánh sáng từ vũ trụ bên kia bị bẻ cong quanh họng tạo thành hiệu ứng thấu kính hấp dẫn.",
        en: "Unlike a flat disk in old movies, a wormhole mouth in 3D space is a sphere. Light from the far universe bends around the throat, forming a shimmering gravitational lens.",
      },
      {
        id: "embed",
        cam: "embed",
        dur: 10.0,
        vi: "Chuyển sang sơ đồ nhúng Flamm / Morris–Thorne: mặt cong thể hiện hai tấm không gian nối liền bởi cổ họng bán kính ρ. Tia sáng chạy dọc theo đường trắc địa uốn cong mượt mà.",
        en: "In the Flamm / Morris–Thorne embedding diagram, the curved surface links two sheets of space across a throat of radius ρ. Light rays glide along smooth curved geodesics.",
      },
      {
        id: "exotic",
        cam: "embed",
        dur: 10.0,
        vi: "Lỗ giun đi xuyên qua được vẫn chỉ là giả thuyết toán học. Theo sách Black Holes and Time Warps của Kip Thorne, việc chống sập họng đòi hỏi vật chất ngoại lai vi phạm điều kiện năng lượng rỗng.",
        en: "Traversable wormholes remain a mathematical hypothesis. As Kip Thorne notes in Black Holes and Time Warps, preventing throat collapse demands exotic matter violating the null energy condition.",
      },
    ],
    hole: [
      {
        id: "horizon",
        cam: "overview",
        dur: 8.5,
        vi: "Chân trời sự kiện nằm ở bán kính Schwarzschild Rₛ = 2GM/c². Bên ngoài, đĩa bồi tụ quay gần tốc độ ánh sáng nên phía lao về phía ta sáng trắng xanh do hiệu ứng Doppler tương đối tính.",
        en: "The event horizon sits at the Schwarzschild radius Rₛ = 2GM/c². Outside it, plasma orbits near light speed, so the approaching side beams blue-white gold from relativistic Doppler boosting.",
      },
      {
        id: "roche",
        cam: "chase",
        dur: 9.5,
        vi: "Khi hành tinh giống Trái Đất tới gần Sgr A* hơn giới hạn Roche (~13,8 Rₛ), lực thủy triều kéo giãn lớp vỏ thành hai dải plasma và đá nóng chảy. Ngược lại, M87* lớn đến mức nuốt trọn Trái Đất trước khi kịp xé.",
        en: "When an Earth-like planet enters Sgr A*'s Roche limit (~13.8 Rₛ), tidal forces stretch it into twin molten streams. By contrast, M87* is so massive that it swallows Earth whole before tearing it apart.",
      },
      {
        id: "time",
        cam: "overview",
        dur: 8.5,
        vi: "Đồng hồ rơi càng gần chân trời càng chạy chậm hơn so với người đứng xa theo hệ số √(1 − Rₛ/r), đồng thời ánh sáng bị dịch đỏ hấp dẫn và mờ dần.",
        en: "A clock falling near the horizon ticks slower than a distant observer's clock by √(1 − Rₛ/r), while escaping photons suffer gravitational redshift and dim toward darkness.",
      },
    ],
    drop: [
      {
        id: "galileo",
        cam: "tower",
        dur: 8.5,
        vi: "Trong chân không không có lực cản không khí, bi thép và lông chim chịu cùng gia tốc g = GM/R² nên chạm đất cùng một lúc — thí nghiệm nổi tiếng của Apollo 15 trên Mặt Trăng.",
        en: "In a vacuum without air drag, a steel ball and a feather experience the exact same acceleration g = GM/R² and land together — recreated by Apollo 15 on the Moon.",
      },
      {
        id: "terrain",
        cam: "astronaut",
        dur: 8.5,
        vi: "Địa hình được dựng từ dữ liệu độ cao thật của tàu LRO/LOLA. Với trọng lực chỉ 1,62 m/s² (bằng 1/6 Trái Đất), phi hành gia di chuyển bằng những bước bật nhảy dài và tung bụi theo quỹ đạo parabol.",
        en: "This terrain is built from real NASA LRO/LOLA elevation data. At 1.62 m/s² — one-sixth of Earth gravity — the astronaut moves in long bounding strides while dust arcs along pure ballistic parabolas.",
      },
    ],
    orbit: [
      {
        id: "nemo",
        cam: "nemo",
        dur: 9.0,
        vi: "Từ Điểm Nemo giữa Thái Bình Dương, tàu con Elytra rời boong tuần dương hạm Asteria, vượt qua cực đại áp suất động Max-Q và đường Kármán 100 km khi bầu trời chuyển đen và lộ rõ đường cong Trái Đất.",
        en: "From Point Nemo in the South Pacific, the Elytra shuttle lifts off cruiser Asteria, punches through Max-Q and the 100 km Kármán line as the sky turns black and Earth's blue limb curves below.",
      },
      {
        id: "newton",
        cam: "orbit",
        dur: 9.0,
        vi: "Ở độ cao 400 km, vận tốc quỹ đạo tròn khoảng 7,67 km/s. Vệ tinh thực ra luôn rơi về phía Trái Đất, nhưng bay ngang đủ nhanh khiến mặt đất cong đi kịp.",
        en: "At 400 km altitude, circular orbital speed is about 7.67 km/s. A satellite is continuously falling toward Earth, yet moving sideways fast enough that the horizon curves away beneath it.",
      },
    ],
    fast: [
      {
        id: "mach",
        cam: "flight",
        dur: 8.5,
        vi: "Khi vượt mốc âm thanh Mach 1 (343 m/s), sóng áp suất nén thành hình nón Prandtl–Glauert và tạo ra tiếng nổ siêu thanh. Khi tốc độ tiếp tục tăng, quỹ đạo Trái Đất và Hệ Mặt Trời nhanh chóng lùi lại.",
        en: "Crossing Mach 1 (343 m/s) compresses pressure waves into a Prandtl–Glauert shock cone and a sonic boom. Accelerating further leaves Earth and the Solar System swiftly behind.",
      },
      {
        id: "relativity",
        cam: "flight",
        dur: 9.5,
        vi: "Gần tốc độ ánh sáng c, quang sai tương đối tính gom các ngôi sao về phía trước và dịch xanh; phía sau đỏ và tối dần. Hệ số Lorentz γ càng lớn, đồng hồ trên tàu chạy càng chậm so với Trái Đất.",
        en: "Near light speed c, relativistic aberration crowds stars forward and shifts them blue, while stars behind turn red and dim. Higher Lorentz factor γ slows ship proper time relative to Earth.",
      },
      {
        id: "laniakea",
        cam: "lani",
        dur: 11.5,
        vi: "Siêu đám Laniakea rộng khoảng 520 triệu năm ánh sáng và chứa khoảng 100.000 thiên hà lớn (Tully và cộng sự, 2014, Đại học Hawaii). Chấm đỏ phóng to minh họa Dải Ngân Hà ở vùng rìa, xuôi theo các dòng vận tốc vàng cam đổ về Vật Hút Lớn ở hướng Norma. Do giãn nở vũ trụ, Laniakea không liên kết vĩnh viễn; dữ liệu Cosmicflows-4 năm 2024 còn gợi ý nó có thể thuộc lưu vực Shapley lớn hơn.",
        en: "The Laniakea Supercluster spans roughly 520 million light-years and holds about 100,000 large galaxies (Tully et al., 2014, University of Hawaii). The enlarged red dot marks our Milky Way on its outskirts, drifting along golden peculiar-velocity streams toward the Great Attractor near Norma. Cosmic expansion prevents Laniakea from staying bound forever, and 2024 Cosmicflows-4 data suggests it may belong to the larger Shapley basin.",
      },
      {
        id: "horizon",
        cam: "flight",
        dur: 10.0,
        vi: "Chân trời hạt hiện ở khoảng 46,5 tỷ năm ánh sáng nhờ không gian giãn nở. Do năng lượng tối tăng tốc giãn nở vũ trụ, chân trời sự kiện vũ trụ hiện chỉ khoảng 16,5 tỷ năm ánh sáng.",
        en: "The particle horizon lies about 46.5 billion light-years away due to cosmic expansion. Because dark energy accelerates expansion, our cosmic event horizon is roughly 16.5 billion light-years.",
      },
    ],
  };

  function pickVoice(voices, lang) {
    const want = lang === "vi" ? "vi-vn" : "en-us";
    const pre = lang === "vi" ? "vi" : "en";
    const QUALITY = /natural|neural|online|enhanced|premium|wavenet|studio|chirp/i;
    const NOVELTY = /zarvox|trinoids|whisper|bells|boing|bubbles|cellos|bad news|good news|pipe organ|jester|superstar|wobble|albert|bahh|deranged|hysterical/i;
    let best = null, bs = 0;
    for (let i = 0; i < (voices || []).length; i++) {
      const v = voices[i];
      const vl = String(v.lang || "").toLowerCase().replace(/_/g, "-");
      let sc = 0;
      if (vl === want) sc = 4;
      else if (lang !== "vi" && vl === "en-gb") sc = 3;
      else if (vl === pre || vl.indexOf(pre + "-") === 0) sc = 2;
      if (!sc) continue;
      if (v.localService) sc += 1;
      if (v.default) sc += 0.5;
      if (QUALITY.test(v.name || "")) sc += 3;
      if (NOVELTY.test(v.name || "")) sc = Math.max(0.1, sc - 5);
      if (sc > bs) { bs = sc; best = v; }
    }
    return best;
  }

  function createEngine(opts) {
    opts = opts || {};
    const onState = typeof opts.onState === "function" ? opts.onState : () => {};
    const sound = opts.sound || null;
    const st = {
      active: false,
      paused: false,
      muted: false,
      mode: "both", // "vi" | "en" | "both"
      scriptId: null,
      index: 0,
      speakingLang: "vi",
      text: "",
      cam: null,
      token: 0,
    };
    let timer = null;
    let ambNodes = null;

    function clearTimer() {
      if (timer) { clearTimeout(timer); timer = null; }
    }

    function cancelSpeech() {
      if (typeof window !== "undefined" && window.speechSynthesis) {
        try { window.speechSynthesis.cancel(); } catch (_) {}
      }
    }

    function stopAmbient() {
      if (!ambNodes) return;
      try {
        ambNodes.gain.gain.setTargetAtTime(0.0001, ambNodes.ctx.currentTime, 0.15);
        const old = ambNodes;
        setTimeout(() => {
          try { old.oscs.forEach((o) => o.stop()); old.gain.disconnect(); } catch (_) {}
        }, 450);
      } catch (_) {}
      ambNodes = null;
    }

    function startAmbient(kind) {
      stopAmbient();
      if (st.muted || !sound || !sound.c || sound.c.state === "suspended") return;
      const c = sound.c;
      try {
        const gain = c.createGain();
        gain.gain.value = 0.0001;
        gain.connect(c.destination);
        const oscs = [];
        const freqs = kind === "dyson" ? [55, 82.4, 164.8] : kind === "worm" ? [48.99, 73.42, 110] : kind === "hole" ? [41.2, 61.7] : [55, 110];
        const filter = c.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = kind === "dyson" ? 240 : 180;
        filter.connect(gain);
        freqs.forEach((f, i) => {
          const o = c.createOscillator();
          o.type = i === 0 ? "sine" : "triangle";
          o.frequency.value = f;
          const og = c.createGain();
          og.gain.value = i === 0 ? 0.55 : 0.2 / i;
          o.connect(og);
          og.connect(filter);
          o.start();
          oscs.push(o);
        });
        gain.gain.setTargetAtTime(0.022, c.currentTime, 0.6);
        ambNodes = { ctx: c, gain, oscs };
      } catch (_) {}
    }

    function emit() {
      const list = SCRIPTS[st.scriptId] || [];
      onState({
        active: st.active,
        paused: st.paused,
        muted: st.muted,
        mode: st.mode,
        scriptId: st.scriptId,
        index: st.index,
        total: list.length,
        speakingLang: st.speakingLang,
        text: st.text,
        cam: st.cam,
      });
    }

    function speakLine(text, lang, durSec, myToken, done) {
      if (myToken !== st.token || !st.active || st.paused) return;
      st.speakingLang = lang;
      st.text = text;
      emit();

      const synth = typeof window !== "undefined" ? window.speechSynthesis : null;
      if (st.muted || !synth || typeof SpeechSynthesisUtterance === "undefined") {
        timer = setTimeout(() => { if (myToken === st.token) done(); }, Math.max(2500, durSec * 1000));
        return;
      }

      let finished = false;
      const finishOnce = () => {
        if (finished || myToken !== st.token) return;
        finished = true;
        clearTimer();
        done();
      };

      const voices = synth.getVoices ? synth.getVoices() : [];
      const voice = pickVoice(voices, lang);
      // Fallback timer guarantees tour never hangs even if headless browser blocks TTS callbacks
      timer = setTimeout(finishOnce, Math.max(3500, (durSec + 2.5) * 1000));

      try {
        if (!voice) {
          clearTimer();
          timer = setTimeout(finishOnce, Math.max(2600, durSec * 1000));
          return;
        }
        const u = new SpeechSynthesisUtterance(text);
        u.voice = voice;
        u.lang = voice.lang || (lang === "vi" ? "vi-VN" : "en-US");
        u.rate = lang === "vi" ? 0.96 : 0.95;
        u.pitch = 1.0;
        u.onend = () => {
          clearTimer();
          timer = setTimeout(finishOnce, 350);
        };
        u.onerror = () => {
          clearTimer();
          timer = setTimeout(finishOnce, Math.max(2600, durSec * 700));
        };
        synth.speak(u);
      } catch (_) {
        clearTimer();
        timer = setTimeout(finishOnce, Math.max(2600, durSec * 1000));
      }
    }

    function playStep(idx) {
      const list = SCRIPTS[st.scriptId];
      if (!list || !list.length || idx >= list.length) {
        stop();
        return;
      }
      clearTimer();
      cancelSpeech();
      const myToken = ++st.token;
      st.index = idx;
      const ch = list[idx];
      st.cam = ch.cam || null;
      if (typeof opts.onChapter === "function") opts.onChapter(ch, idx, list.length);

      const next = () => {
        if (myToken !== st.token || !st.active || st.paused) return;
        if (idx + 1 < list.length) playStep(idx + 1);
        else stop();
      };

      if (st.mode === "both") {
        speakLine(ch.vi, "vi", ch.dur * 0.52, myToken, () => {
          speakLine(ch.en, "en", ch.dur * 0.52, myToken, next);
        });
      } else {
        const l = st.mode === "en" ? "en" : "vi";
        speakLine(ch[l], l, ch.dur * 0.85, myToken, next);
      }
    }

    function start(scriptId, mode) {
      if (!SCRIPTS[scriptId]) return;
      if (mode === "vi" || mode === "en" || mode === "both") st.mode = mode;
      st.active = true;
      st.paused = false;
      st.scriptId = scriptId;
      startAmbient(scriptId);
      playStep(0);
    }

    function togglePause() {
      if (!st.active) return;
      if (st.paused) {
        st.paused = false;
        startAmbient(st.scriptId);
        playStep(st.index);
      } else {
        st.paused = true;
        ++st.token;
        clearTimer();
        cancelSpeech();
        stopAmbient();
        emit();
      }
    }

    function setMode(mode) {
      if (mode !== "vi" && mode !== "en" && mode !== "both") return;
      st.mode = mode;
      if (st.active && !st.paused) playStep(st.index);
      else emit();
    }

    function setMuted(m) {
      st.muted = !!m;
      if (st.muted) {
        cancelSpeech();
        stopAmbient();
      } else if (st.active && !st.paused) {
        startAmbient(st.scriptId);
      }
      emit();
    }

    function stop() {
      ++st.token;
      clearTimer();
      cancelSpeech();
      stopAmbient();
      st.active = false;
      st.paused = false;
      st.text = "";
      st.cam = null;
      emit();
    }

    function sonicBoom() {
      if (st.muted || !sound || !sound.c) return;
      const c = sound.c;
      try {
        const len = Math.floor(c.sampleRate * 0.55);
        const buf = c.createBuffer(1, len, c.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          const t = i / c.sampleRate;
          const n = Math.random() * 2 - 1;
          d[i] = (n * 0.65 + Math.sin(2 * Math.PI * 55 * Math.exp(-t * 3) * t) * 0.85) * Math.exp(-t * 7.5);
        }
        const src = c.createBufferSource();
        src.buffer = buf;
        const lp = c.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(1100, c.currentTime);
        lp.frequency.exponentialRampToValueAtTime(90, c.currentTime + 0.5);
        const g = c.createGain();
        g.gain.value = 0.28;
        src.connect(lp); lp.connect(g); g.connect(c.destination);
        src.start();
      } catch (_) {}
    }

    return { start, stop, togglePause, setMode, setMuted, sonicBoom, get state() { return Object.assign({}, st); } };
  }

  const api = { SCRIPTS, pickVoice, createEngine };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.LabNarration = api;
})(typeof window !== "undefined" ? window : globalThis);
