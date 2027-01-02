(function (global) {
  "use strict";

  const DEG = Math.PI / 180;
  const SPRITE_SIZE = 256;
  const HALF = 128;
  const UNIT_PX = 116;

  // Mythological metadata + rich search aliases for all 24 IAU constellations
  const MYTH_META = {
    Ori: {
      figureVi: "Chàng Thợ Săn Lạp Hộ vung chùy & khiên da sư tử",
      figureEn: "Orion the Hunter wielding club & lion-pelt shield",
      aliases: "tho san lap ho hunter betelgeuse rigel bellatrix sword belt kiem dai lung nguoi di san",
      mythVi: "Trong thần thoại Hy Lạp, Orion là người thợ săn vĩ đại nhất bầu trời: hai vai là Betelgeuse & Bellatrix, ba ngôi sao thẳng hàng tạo thành thắt lưng đeo thanh kiếm, còn Rigel và Saiph là đôi chân vững chãi khi vung chùy đối đầu Bò Rừng Kim Ngưu.",
      mythEn: "Greek mythology's giant Hunter: Betelgeuse and Bellatrix form his broad shoulders, three bright Belt stars carry his sword, and Rigel/Saiph stride forward raising his club and lion-hide shield toward Taurus.",
    },
    UMa: {
      figureVi: "Gấu Lớn Đại Hùng & chiếc gáo Bắc Đẩu",
      figureEn: "The Great Bear & the Big Dipper",
      aliases: "dai hung gau lon bac dau big dipper plough bear dubhe merak",
      mythVi: "Nàng tiên Callisto bị hóa thành Gấu Lớn và được Zeus đưa lên trời. Bốn ngôi sao tạo thành thân gấu và ba ngôi sao uốn cong là chiếc đuôi dài — cũng chính là nhóm 7 sao Bắc Đẩu quen thuộc để tìm sao Bắc Cực.",
      mythEn: "Transformed into the Great Bear by Hera and lifted to the stars by Zeus. Its famed Big Dipper forms the bear's hindquarters and sweeping tail, forever circling the north celestial pole.",
    },
    And: {
      figureVi: "Công chúa Tiên Nữ Andromeda bị xiềng xích",
      figureEn: "Princess Andromeda in chains",
      aliases: "tien nu cong chua andromeda m31 thien ha princess chains",
      mythVi: "Công chúa Andromeda dang rộng đôi tay bị xiềng bên vách đá chờ chàng Perseus giải cứu. Trên phần hông chòm sao ẩn chứa Thiên hà Tiên Nữ M31 cách chúng ta 2,5 triệu năm ánh sáng.",
      mythEn: "Chained princess stretching her arms across the autumn sky awaiting Perseus, hosting the nearby 2.5-million-light-year Andromeda Galaxy (M31).",
    },
    Cas: {
      figureVi: "Nữ hoàng Thiên Hậu ngồi trên ngai vàng chữ W",
      figureEn: "Queen Cassiopeia seated on her celestial throne",
      aliases: "thien hau nu hoang queen throne chu w mirror",
      mythVi: "Năm ngôi sao hình chữ W/M tượng trưng cho ngai vàng của Nữ hoàng kiêu hãnh Cassiopeia cầm chiếc gương soi, xoay quanh cực bắc thiên cầu đối diện Gấu Lớn.",
      mythEn: "The unmistakable W-shaped throne of vain Queen Cassiopeia holding her mirror, forever wheeling opposite Ursa Major around the northern pole.",
    },
    Cyg: {
      figureVi: "Chim Thiên Nga sải cánh dọc Dải Ngân Hà",
      figureEn: "Cygnus the Swan gliding down the Milky Way",
      aliases: "thien nga chim swan northern cross deneb milky way",
      mythVi: "Chòm sao hình Thập Tự Phương Bắc với ngôi sao Deneb rực sáng ở phần đuôi, cổ dài vươn về sao Albireo và đôi cánh rộng dang ngang dòng sông sao Ngân Hà.",
      mythEn: "Soaring swan spanning the Milky Way: bright Deneb crowns its tail while Albireo marks its beak and broad wings form the Northern Cross.",
    },
    Lyr: {
      figureVi: "Đàn hạc Thiên Cầm của nhạc công Orpheus",
      figureEn: "Lyra the celestial harp of Orpheus",
      aliases: "thien cam dan hac harp lyre vega sao chuc nu",
      mythVi: "Cây đàn Lia thần thoại làm từ mai rùa và sừng linh dương với sao Chức Nữ (Vega) xanh lam rực rỡ đính trên cần đàn, vang vọng khúc nhạc mê hoặc cả cõi âm.",
      mythEn: "Apollo's golden tortoise-shell lyre gifted to Orpheus, anchored by brilliant blue-white Vega gleaming at the upper frame.",
    },
    Aql: {
      figureVi: "Đại bàng Thiên Ưng sải cánh mang tia sét Zeus",
      figureEn: "Aquila the Eagle carrying Zeus's thunderbolts",
      aliases: "thien ung dai bang eagle altair sao nguu lang",
      mythVi: "Chú đại bàng kiêu dũng với ngôi sao Ngưu Lang (Altair) ngay phần cổ, lao xuống từ dải Ngân Hà đối diện cây đàn Thiên Cầm qua câu chuyện Ngưu Lang – Chức Nữ.",
      mythEn: "Swift eagle soaring along the Milky Way with gleaming Altair at its breast, separated by the celestial river from Vega.",
    },
    Tau: {
      figureVi: "Bò Tót Kim Ngưu với đôi sừng dài rực lửa",
      figureEn: "Taurus the charging Bull with sweeping horns",
      aliases: "kim nguu bo tot bull aldebaran pleiades tua rua",
      mythVi: "Đầu bò chữ V quanh cụm sao Hyades với con mắt đỏ rực Aldebaran đang húc thẳng về phía Thợ Săn Orion, cụm Tua Rua (M45) lấp lánh trên bờ vai.",
      mythEn: "Charging celestial bull whose fiery red eye Aldebaran anchors the V-shaped Hyades face while the Pleiades shimmer on its shoulder.",
    },
    Gem: {
      figureVi: "Cặp song sinh Castor & Pollux kề vai",
      figureEn: "Twins Castor and Pollux standing shoulder-to-shoulder",
      aliases: "song tu cap song sinh twins castor pollux",
      mythVi: "Hai anh em song sinh bất tử Castor và Pollux đứng song hành nối tay nhau bảo vệ các thủy thủ trên đại dương bão tố.",
      mythEn: "Devoted twin brothers Castor and Pollux linked arm-in-arm, patrons of navigators in ancient Mediterranean lore.",
    },
    Leo: {
      figureVi: "Sư Tử Nemea oai phong bờm uốn lưỡi liềm",
      figureEn: "Leo the Nemean Lion with sickle mane",
      aliases: "su tu lion regulus sickles",
      mythVi: "Con sư tử mình đồng da sắt của đỉnh Nemea: cụm sao hình dấu hỏi ngược tạo thành bờm và chiếc đầu kiêu hãnh bên trái tim Regulus.",
      mythEn: "Fierce Nemean Lion crouching beneath Regulus, with the bright Sickle curve forming its proud head and mane.",
    },
    Vir: {
      figureVi: "Nữ thần Xử Nữ có cánh cầm bó lúa Spica",
      figureEn: "Virgo the Winged Maiden holding a wheat sheaf",
      aliases: "xu nu trinh nu maiden spica lua mi",
      mythVi: "Nữ thần mùa màng và công lý Astraea với đôi cánh thanh thoát, tay nâng bông lúa chín tượng trưng bởi ngôi sao Spica trắng xanh rực rỡ.",
      mythEn: "Winged maiden of harvest and justice cradling a golden ear of grain marked by blue-white Spica.",
    },
    Sco: {
      figureVi: "Bọ Cạp khổng lồ giương càng và đuôi độc cong",
      figureEn: "Scorpius lifting giant pincers and curved stinger",
      aliases: "bo cap scorpion antares ho cap",
      mythVi: "Một trong những chòm sao dễ hình dung nhất: bộ càng mở rộng bên phải, trái tim đỏ Antares rực cháy giữa lưng và chiếc đuôi uốn cong vút ngòi nọc.",
      mythEn: "Unmistakable celestial scorpion: red supergiant Antares burns in its armored thorax as its segmented tail curls to a barbed stinger.",
    },
    Sgr: {
      figureVi: "Nhân Mã bán nhân bán mã giương cung tên",
      figureEn: "Sagittarius the Centaur Archer aiming his bow",
      aliases: "nhan ma cung thu centaur archer teapot",
      mythVi: "Chiến binh nửa người nửa ngựa thông thái Chiron giương cánh cung vàng nhắm thẳng về trái tim Bọ Cạp và hướng tâm Dải Ngân Hà.",
      mythEn: "Centaur archer drawing his bow across the dense star clouds of the Galactic Center toward Scorpius.",
    },
    CMa: {
      figureVi: "Chó Săn Đại Khuyển lao theo sau Thợ Săn",
      figureEn: "Canis Major the Great Hound bounding past Sirius",
      aliases: "dai khuyen cho san hound dog sirius thien lang",
      mythVi: "Chú chó săn trung thành bám gót chân Orion, mang trên vòng cổ ngôi sao Thiên Lang (Sirius) — ngôi sao sáng nhất bầu trời đêm.",
      mythEn: "Orion's swift hunting hound sporting Sirius—brightest star in Earth's night sky—blazing like a jewel at its collar.",
    },
    Cru: {
      figureVi: "Thánh Giá Phương Nam & La bàn hàng hải cổ",
      figureEn: "Crux the Southern Cross compass starlight",
      aliases: "nam thap tu thanh gia phuong nam southern cross",
      mythVi: "Chòm sao nhỏ nhưng sáng rực bầu trời phương Nam, đóng vai trò la bàn tự nhiên chỉ thẳng hướng cực Nam thiên cầu cho các đoàn thám hiểm biển.",
      mythEn: "Iconic kite-shaped Southern Cross pointing maritime explorers straight toward the south celestial pole.",
    },
    Peg: {
      figureVi: "Ngựa Thần có cánh Phi Mã tung vó",
      figureEn: "Pegasus the Winged Horse galloping skyward",
      aliases: "phi ma ngua than co canh winged horse square",
      mythVi: "Hình vuông lớn Pegasus là phần thân lực lưỡng của chú ngựa trắng có cánh sải bước trên tầng mây.",
      mythEn: "The Great Square outlines the winged stallion's torso as broad feathered pinions sweep upward.",
    },
    Per: {
      figureVi: "Anh hùng Anh Tiên giơ gươm và khiên Medusa",
      figureEn: "Hero Perseus raising blade and Medusa shield",
      aliases: "anh tien anh hung hero algol medusa sword",
      mythVi: "Chàng Perseus đội mũ có cánh giơ cao thanh kiếm cong cứu công chúa Andromeda, tay kia xách chiếc khiên mang đầu quỷ Medusa với ngôi sao nháy Algol.",
      mythEn: "Courageous hero wielding curved harpe sword while holding the Gorgon shield marked by blinking Demon Star Algol.",
    },
    Ari: {
      figureVi: "Cừu Lông Vàng Bạch Dương uốn sừng xoắn",
      figureEn: "Aries the Golden-Fleece Ram",
      aliases: "bach duong cuu vang ram",
      mythVi: "Chú cừu đực có bộ lông vàng thần thoại bay vút qua biển Aegean, đôi sừng xoắn cong uốn lượn bên ba ngôi sao sáng nhất.",
      mythEn: "Leaping ram of the Golden Fleece whose sweeping spiral horns crown its bright triangular head.",
    },
    Lib: {
      figureVi: "Chiếc cân công lý Thiên Bình cân linh hồn",
      figureEn: "Libra the golden Scales of Justice",
      aliases: "thien binh cai can scales justice",
      mythVi: "Biểu tượng duy nhất không phải sinh vật trong Hoàng Đạo: cán cân bằng vàng thăng bằng hai đĩa cân phát sáng cạnh nữ thần công lý Xử Nữ.",
      mythEn: "Zodiac's luminous golden balance scales held aloft beside Astraea, weighing truth and cosmic harmony.",
    },
    Aqr: {
      figureVi: "Người mang bình Bảo Bình rót dòng suối sao",
      figureEn: "Aquarius the Water-Bearer pouring starry streams",
      aliases: "bao binh binh nuoc water bearer",
      mythVi: "Chàng Ganymede nghiêng chiếc bình gốm cổ tuôn dòng nước ánh sáng bất tử uốn lượn xuống bầu trời phương Nam.",
      mythEn: "Ancient cupbearer tilting a gleaming amphora to pour twin shimmering cascades across the autumn night.",
    },
    Psc: {
      figureVi: "Đôi cá Song Ngư nối dải ruy-băng ánh sáng",
      figureEn: "Pisces twin Fish linked by a celestial ribbon",
      aliases: "song ngu hai con ca twin fish",
      mythVi: "Hai chú cá bơi về hai hướng vuông góc được buộc nối với nhau bằng sợi dây lụa óng ánh thắt nút tại ngôi sao Alrescha.",
      mythEn: "Nymphs transformed into twin fish swimming apart yet joined by a luminous knotted cord.",
    },
    Cnc: {
      figureVi: "Cua Khổng Lồ Cự Giải giương đôi càng",
      figureEn: "Cancer the Giant Crab guarding the Beehive cluster",
      aliases: "cu giai con cua crab beehive m44",
      mythVi: "Chú cua giáp cứng giương đôi càng hướng lên trời, ẩn trong mai cua là cụm sao Tổ Ong M44 lấp lánh như sương bạc.",
      mythEn: "Armored crab raising dual pincers around its shell, cradling the shimmering Beehive Cluster (M44) within.",
    },
    Cap: {
      figureVi: "Dê Biển Ma Kết mình dê đuôi cá vảy bạc",
      figureEn: "Capricornus the Sea-Goat with coiled fishtail",
      aliases: "ma ket de bien sea goat",
      mythVi: "Sinh vật nửa dê núi có cặp sừng cong vút, nửa dưới uốn lượn thành đuôi cá lấp lánh của vị thần Pan khi nhảy xuống sông Nile.",
      mythEn: "Mythical sea-goat combining mountain goat horns and forelegs with a shimmering scaled mermaid tail.",
    },
    Boo: {
      figureVi: "Người chăn bò Mục Phu cầm gậy & liềm cạnh Arcturus",
      figureEn: "Bootes the Herdsman striding beside Arcturus",
      aliases: "muc phu nguoi chan cuu herdsman arcturus scythe",
      mythVi: "Chàng mục đồng khổng lồ cầm gậy mục tử và lưỡi liềm vàng dẫn đàn gấu quay quanh Bắc Cực, chân phải đính viên ngọc cam Arcturus rực rỡ.",
      mythEn: "Celestial herdsman driving Ursa Major around the pole with shepherd's crook raised and orange giant Arcturus blazing at his knee.",
    },
  };

  const _frameCache = new Map();
  const _spriteCache = new Map();

  function norm3(v) {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  }

  function dot3(a, b) {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  }

  function raDecToVec(raDeg, decDeg) {
    const r = raDeg * DEG;
    const d = decDeg * DEG;
    const cd = Math.cos(d);
    return [cd * Math.cos(r), cd * Math.sin(r), Math.sin(d)];
  }

  function vecToRaDec(v) {
    const u = norm3(v);
    const ra = ((Math.atan2(u[1], u[0]) / DEG) + 360) % 360;
    const dec = Math.asin(Math.max(-1, Math.min(1, u[2]))) / DEG;
    return { ra, dec };
  }

  function computeConstellationFrame(con) {
    if (!con || !con.id) return null;
    if (_frameCache.has(con.id)) return _frameCache.get(con.id);

    const pts = [];
    (con.lines || []).forEach((seg) => {
      seg.forEach((pt) => pts.push(pt));
    });
    if (!pts.length) pts.push([con.ra || 0, con.dec || 0]);

    let sx = 0, sy = 0, sz = 0;
    pts.forEach((pt) => {
      const v = raDecToVec(pt[0], pt[1]);
      sx += v[0];
      sy += v[1];
      sz += v[2];
    });
    const C = norm3([sx, sy, sz]);
    const cen = vecToRaDec(C);
    const r0 = cen.ra * DEG;
    const d0 = cen.dec * DEG;

    const E = norm3([-Math.sin(r0), Math.cos(r0), 0]);
    const N = norm3([
      -Math.sin(d0) * Math.cos(r0),
      -Math.sin(d0) * Math.sin(r0),
      Math.cos(d0),
    ]);

    let maxAbs = 0;
    pts.forEach((pt) => {
      const v = raDecToVec(pt[0], pt[1]);
      const denom = Math.max(0.15, dot3(v, C));
      const u = -dot3(v, E) / denom / DEG;
      const vv = -dot3(v, N) / denom / DEG;
      maxAbs = Math.max(maxAbs, Math.abs(u), Math.abs(vv));
    });

    const spanDeg = Math.max(6, maxAbs * 1.45);
    const t = Math.tan(spanDeg * DEG);
    const westVec = norm3([C[0] - E[0] * t, C[1] - E[1] * t, C[2] - E[2] * t]);
    const northVec = norm3([C[0] + N[0] * t, C[1] + N[1] * t, C[2] + N[2] * t]);

    const frame = {
      p0: cen,
      p1: vecToRaDec(westVec),
      p2: vecToRaDec(northVec),
      spanDeg,
    };
    _frameCache.set(con.id, frame);
    return frame;
  }

  /* =================================================================
     STAR WALK / STELLARIUM STYLE TRANSLUCENT PAINTERLY HELPERS
     ================================================================= */
  function createCanvas() {
    const c = document.createElement("canvas");
    c.width = SPRITE_SIZE;
    c.height = SPRITE_SIZE;
    return c;
  }

  function strokeSmooth(ctx, pts, width, col, close) {
    if (!pts || pts.length < 2) return;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i][0], pts[i][1]);
    }
    if (close) ctx.closePath();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = width;
    ctx.strokeStyle = col;
    ctx.stroke();
    ctx.restore();
  }

  function washPoly(ctx, pts, fillStyle, glowCol) {
    if (!pts || pts.length < 3) return;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) * 0.5;
      const my = (pts[i][1] + pts[i + 1][1]) * 0.5;
      ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last[0], last[1]);
    ctx.closePath();
    if (glowCol) {
      ctx.shadowColor = glowCol;
      ctx.shadowBlur = 11;
    }
    ctx.fillStyle = fillStyle;
    ctx.fill();
    ctx.restore();
  }

  function celestialFill(ctx, x0, y0, x1, y1, tintGold) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    if (tintGold) {
      g.addColorStop(0, "rgba(229, 198, 128, 0.36)");
      g.addColorStop(0.5, "rgba(154, 198, 245, 0.30)");
      g.addColorStop(1, "rgba(110, 152, 218, 0.18)");
    } else {
      g.addColorStop(0, "rgba(164, 206, 252, 0.36)");
      g.addColorStop(0.55, "rgba(116, 162, 226, 0.28)");
      g.addColorStop(1, "rgba(196, 174, 232, 0.17)");
    }
    return g;
  }

  function hatchFur(ctx, x, y, dx, dy, count, spread, col) {
    ctx.save();
    ctx.strokeStyle = col || "rgba(210, 232, 255, 0.36)";
    ctx.lineWidth = 1.05;
    ctx.lineCap = "round";
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : (i / (count - 1) - 0.5) * spread;
      ctx.beginPath();
      ctx.moveTo(x - dy * t, y + dx * t);
      ctx.lineTo(x + dx - dy * t, y + dy + dx * t);
      ctx.stroke();
    }
    ctx.restore();
  }

  function starAura(ctx, x, y, r, col) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col || "rgba(229, 212, 168, 0.36)");
    g.addColorStop(1, "rgba(120, 165, 240, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Exact star coordinates in 256x256 space pre-matched to computeConstellationFrame():
  // Ori: Btl(92,63), Bel(155,73), Belt(140,129)-(131,136)-(122,142), Rig(177,195), Sai(108,208)
  // UMa: Dub(173,98), Mer(181,126), Phe(145,146), Meg(128,130), Ali(100,133), Miz(76,134), Alk(48,158)
  const PAINTERS = {
    Ori(ctx) {
      const sky = celestialFill(ctx, 70, 20, 195, 215, false);
      const gold = celestialFill(ctx, 110, 115, 205, 160, true);
      // Flowing cloak behind shoulders
      washPoly(ctx, [[92,63],[70,96],[64,156],[98,158],[116,134]], "rgba(130, 166, 224, 0.18)");
      // Broad Hunter torso & tunic skirt
      washPoly(ctx, [[92,63],[124,55],[155,73],[144,129],[121,142],[99,112]], sky, "rgba(120,175,245,0.34)");
      washPoly(ctx, [[121,142],[144,129],[158,166],[134,174],[106,164]], sky);
      // Helmet/head
      ctx.save();
      ctx.fillStyle = "rgba(182, 214, 250, 0.38)";
      ctx.beginPath();
      ctx.arc(124, 42, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(222, 238, 255, 0.62)";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
      // Left raised arm & hunter wooden club (up-left past Betelgeuse)
      strokeSmooth(ctx, [[92,63],[78,44],[68,28]], 7.5, "rgba(155, 196, 245, 0.28)");
      ctx.save();
      ctx.fillStyle = gold;
      ctx.beginPath();
      ctx.moveTo(64, 34);
      ctx.quadraticCurveTo(50, 18, 56, 11);
      ctx.quadraticCurveTo(68, 9, 77, 25);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(229, 198, 128, 0.62)";
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.restore();
      // Right extended arm & curved lion-pelt shield (facing Taurus)
      strokeSmooth(ctx, [[155,73],[184,84]], 6.5, "rgba(155, 196, 245, 0.28)");
      ctx.save();
      ctx.fillStyle = gold;
      ctx.beginPath();
      ctx.moveTo(192, 40);
      ctx.quadraticCurveTo(222, 84, 188, 140);
      ctx.quadraticCurveTo(194, 88, 184, 46);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(229, 206, 152, 0.64)";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
      // Belt & hanging sword
      strokeSmooth(ctx, [[142,127],[120,143]], 4.2, "rgba(229, 198, 128, 0.62)");
      strokeSmooth(ctx, [[128,140],[129,182]], 2.4, "rgba(222, 238, 255, 0.7)");
      strokeSmooth(ctx, [[122,147],[135,147]], 2.2, "rgba(229, 198, 128, 0.65)");
      // Striding legs to Rigel & Saiph
      washPoly(ctx, [[138,152],[158,156],[179,198],[168,204],[145,172]], sky);
      washPoly(ctx, [[110,152],[128,156],[114,210],[101,208],[102,172]], sky);
      // Crisp silver/gold silhouette etchings
      strokeSmooth(ctx, [[92,63],[124,55],[155,73],[144,129],[121,142],[92,63]], 1.2, "rgba(210, 232, 255, 0.45)");
      hatchFur(ctx, 196, 72, 10, 14, 5, 10, "rgba(229, 206, 152, 0.34)");
      starAura(ctx, 92, 63, 20, "rgba(255, 188, 142, 0.30)");
      starAura(ctx, 177, 195, 22, "rgba(162, 206, 255, 0.32)");
    },

    UMa(ctx) {
      const fur = celestialFill(ctx, 44, 72, 228, 192, false);
      // Massive bear torso + arching hindquarters & head toward snout (228,108)
      washPoly(ctx, [
        [100,133], [128,124], [150,98], [178,94], [202,90], [224,104], [226,115],
        [204,124], [190,138], [178,154], [144,158], [116,154], [96,144]
      ], fur, "rgba(120,175,245,0.34)");
      // Bear ears
      washPoly(ctx, [[192,90],[197,74],[206,88]], "rgba(182, 214, 252, 0.42)");
      // Long mythical tail curving across Big Dipper handle
      washPoly(ctx, [[104,132],[78,131],[44,158],[52,165],[82,143],[108,144]], fur);
      // Four sturdy bear legs stepping downward
      washPoly(ctx, [[186,136],[202,134],[216,178],[204,183],[192,162]], fur);
      washPoly(ctx, [[168,146],[184,146],[188,186],[175,188],[168,164]], fur);
      washPoly(ctx, [[138,148],[154,150],[156,192],[143,193],[136,166]], fur);
      washPoly(ctx, [[112,146],[128,150],[132,190],[120,192],[112,168]], fur);
      // Delicate contour strokes + snout & fur lines
      strokeSmooth(ctx, [[48,158],[76,134],[100,133],[128,125],[162,96],[202,90],[225,107],[204,124],[182,146]], 1.35, "rgba(210, 232, 255, 0.52)");
      hatchFur(ctx, 138, 128, 14, -4, 6, 12);
      hatchFur(ctx, 165, 118, 12, 3, 5, 10);
      starAura(ctx, 173, 98, 20);
      starAura(ctx, 48, 158, 18);
    },

    And(ctx) {
      const gown = celestialFill(ctx, 48, 80, 198, 178, false);
      // Flowing princess gown & outstretched arms along chain axis [197,172]..[48,83]
      washPoly(ctx, [[145,97],[112,133],[72,158],[94,186],[142,174],[170,152]], gown, "rgba(130,175,245,0.32)");
      washPoly(ctx, [[112,133],[146,112],[197,172],[178,184],[136,154]], gown);
      // Outstretched chained arms toward top-left & right
      strokeSmooth(ctx, [[112,133],[82,108],[48,83]], 6.5, "rgba(176, 212, 252, 0.34)");
      strokeSmooth(ctx, [[128,115],[145,97],[176,84]], 6.0, "rgba(176, 212, 252, 0.34)");
      // Head & streaming hair
      ctx.save();
      ctx.fillStyle = "rgba(186, 218, 255, 0.42)";
      ctx.beginPath();
      ctx.arc(105, 114, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // Shimmering chain links on wrists
      ctx.save();
      ctx.setLineDash([4, 3]);
      strokeSmooth(ctx, [[48,83],[66,72],[176,84]], 1.4, "rgba(229, 198, 128, 0.56)");
      ctx.restore();
      hatchFur(ctx, 102, 162, 22, 6, 5, 10);
      starAura(ctx, 197, 172, 18);
    },

    Cas(ctx) {
      const robe = celestialFill(ctx, 52, 75, 208, 178, true);
      // Ornate high-backed celestial throne matching W-shape
      washPoly(ctx, [[198,178],[208,128],[172,118],[156,174],[84,174],[60,122],[84,122]], "rgba(223, 188, 114, 0.16)", "rgba(223,188,114,0.28)");
      // Seated Queen Cassiopeia figure
      washPoly(ctx, [[118,86],[144,96],[164,174],[96,172],[104,122]], robe, "rgba(130,175,245,0.3)");
      // Extended arm raising hand mirror to [52,78]
      strokeSmooth(ctx, [[116,112],[84,104],[54,82]], 5.5, "rgba(176, 212, 252, 0.34)");
      // Crown + head
      ctx.save();
      ctx.fillStyle = "rgba(186, 218, 255, 0.42)";
      ctx.beginPath();
      ctx.arc(132, 74, 11, 0, Math.PI * 2);
      ctx.fill();
      strokeSmooth(ctx, [[122,64],[126,55],[132,62],[138,54],[142,64]], 1.6, "rgba(229, 198, 128, 0.72)");
      // Hand mirror circle at [52,78]
      ctx.strokeStyle = "rgba(229, 198, 128, 0.65)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(52, 76, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    },

    Cyg(ctx) {
      const wing = celestialFill(ctx, 76, 78, 204, 206, false);
      // Tail feathers at [92,80], slender body [116,119], long outstretched neck to [201,208]
      washPoly(ctx, [[82,66],[104,72],[126,112],[152,146],[201,208],[194,212],[136,154],[106,126],[76,92]], wing, "rgba(140,188,245,0.34)");
      // Sweeping left & right feathered wings across [167,81] and [78,164]
      washPoly(ctx, [[116,119],[142,84],[182,58],[196,74],[164,104],[134,126]], wing);
      washPoly(ctx, [[116,119],[84,142],[56,174],[74,192],[106,158],[124,132]], wing);
      hatchFur(ctx, 146, 98, 26, -18, 6, 12, "rgba(218, 236, 255, 0.48)");
      hatchFur(ctx, 102, 138, -24, 24, 6, 12, "rgba(218, 236, 255, 0.48)");
      starAura(ctx, 92, 80, 22, "rgba(200, 228, 255, 0.35)");
    },

    Lyr(ctx) {
      const gold = celestialFill(ctx, 84, 72, 178, 198, true);
      // Soundbox around [121,182]..[85,195]
      washPoly(ctx, [[84,182],[124,172],[132,202],[92,210],[74,198]], gold, "rgba(229,198,128,0.34)");
      // Curved S-shaped lyre horns holding Vega [171,77] & crossbar
      strokeSmooth(ctx, [[92,182],[84,138],[108,100],[158,72]], 7.5, "rgba(164, 204, 250, 0.34)");
      strokeSmooth(ctx, [[122,176],[140,136],[148,100],[174,80]], 7.5, "rgba(164, 204, 250, 0.34)");
      strokeSmooth(ctx, [[104,102],[174,77]], 4.0, "rgba(229, 198, 128, 0.68)");
      // 5 glowing golden harp strings
      for (let i = -2; i <= 2; i++) {
        strokeSmooth(ctx, [[132 + i * 7, 94 - i * 3], [104 + i * 5, 184]], 1.0, "rgba(229, 206, 145, 0.56)");
      }
      starAura(ctx, 171, 77, 22, "rgba(170, 212, 255, 0.42)");
    },

    Aql(ctx) {
      const sky = celestialFill(ctx, 86, 74, 210, 186, false);
      // Diving Eagle head [111,109]->[89,150] beak & wide swept wings [208,76] / [161,182]
      washPoly(ctx, [[82,154],[98,126],[118,98],[146,118],[132,148]], sky, "rgba(140,185,245,0.34)");
      washPoly(ctx, [[114,108],[154,74],[212,68],[204,92],[158,108]], sky);
      washPoly(ctx, [[110,134],[144,162],[172,190],[146,192],[118,160]], sky);
      washPoly(ctx, [[134,126],[172,118],[168,142],[132,142]], "rgba(229, 198, 128, 0.22)");
      hatchFur(ctx, 152, 86, 32, -8, 6, 12);
      hatchFur(ctx, 130, 154, 22, 22, 5, 10);
      starAura(ctx, 100, 126, 20);
    },

    Tau(ctx) {
      const bull = celestialFill(ctx, 48, 65, 200, 200, true);
      // Long sweeping bull horns to [48,112] and [67,67]
      strokeSmooth(ctx, [[137,144],[92,130],[48,112]], 6.0, "rgba(229, 206, 152, 0.48)");
      strokeSmooth(ctx, [[147,127],[106,96],[67,67]], 6.0, "rgba(229, 206, 152, 0.48)");
      // Hyades V face + muscular shoulder & charging forelegs right
      washPoly(ctx, [[134,128],[172,124],[182,148],[156,162],[134,148]], bull, "rgba(223,188,114,0.28)");
      washPoly(ctx, [[156,144],[198,148],[216,178],[194,206],[164,196],[150,168]], celestialFill(ctx, 150, 140, 215, 205, false));
      // Foreleg kicking down
      strokeSmooth(ctx, [[168,178],[144,202]], 6.5, "rgba(164, 204, 250, 0.34)");
      strokeSmooth(ctx, [[192,184],[186,214]], 6.5, "rgba(164, 204, 250, 0.34)");
      // Aldebaran fiery red eye aura
      starAura(ctx, 137, 144, 20, "rgba(255, 165, 110, 0.36)");
    },

    Gem(ctx) {
      const twin = celestialFill(ctx, 56, 62, 202, 208, false);
      // Castor (upper twin [78,65]..[194,127]) & Pollux (lower twin [55,100]..[198,208])
      washPoly(ctx, [[86,74],[144,104],[136,128],[78,94]], twin, "rgba(140,185,245,0.3)");
      washPoly(ctx, [[64,108],[118,148],[108,172],[54,132]], celestialFill(ctx, 54, 108, 120, 174, true));
      // Linked arms between twins
      strokeSmooth(ctx, [[110,104],[92,126]], 5.5, "rgba(222, 238, 255, 0.38)");
      // Striding legs
      strokeSmooth(ctx, [[140,114],[194,127]], 6.0, "rgba(154, 198, 245, 0.32)");
      strokeSmooth(ctx, [[112,158],[198,208]], 6.0, "rgba(229, 198, 128, 0.32)");
      // Twin heads
      ctx.save();
      ctx.fillStyle = "rgba(196, 224, 255, 0.42)";
      ctx.beginPath();
      ctx.arc(78, 65, 11, 0, Math.PI * 2);
      ctx.arc(55, 100, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      starAura(ctx, 78, 65, 18);
      starAura(ctx, 55, 100, 18, "rgba(255, 205, 140, 0.32)");
    },

    Leo(ctx) {
      const lion = celestialFill(ctx, 48, 92, 196, 174, true);
      // Crouching regal Nemean Lion facing right: Sickle mane around [167,94]..[154,154], back [87,117], tail [48,140]
      washPoly(ctx, [[140,116],[168,90],[194,100],[188,128],[160,152],[138,154]], lion, "rgba(223,188,114,0.34)");
      washPoly(ctx, [[82,116],[144,116],[152,154],[84,146],[74,134]], celestialFill(ctx, 76, 114, 154, 158, false));
      // Flowing mane curls
      hatchFur(ctx, 152, 106, -12, 8, 6, 14, "rgba(229, 204, 142, 0.52)");
      // Paws & long arched tufted tail to [48,140]
      strokeSmooth(ctx, [[154,152],[184,166]], 6.5, "rgba(229, 198, 128, 0.34)");
      strokeSmooth(ctx, [[90,144],[68,168]], 6.5, "rgba(164, 204, 250, 0.34)");
      strokeSmooth(ctx, [[84,124],[56,122],[48,140]], 3.2, "rgba(229, 198, 128, 0.56)");
      starAura(ctx, 154, 154, 22, "rgba(182, 214, 255, 0.38)");
    },

    Vir(ctx) {
      const maiden = celestialFill(ctx, 64, 58, 210, 198, false);
      // Winged Maiden draped across [101,61]..[132,135]..[208,116] & [67,195] (Spica)
      washPoly(ctx, [[118,98],[146,120],[208,116],[198,140],[138,154],[94,146]], maiden, "rgba(140,188,245,0.32)");
      // Angelic wing arching upward toward [101,61]
      washPoly(ctx, [[132,126],[104,76],[101,56],[128,68],[150,114]], "rgba(196, 222, 255, 0.28)");
      // Extended arm cradling glowing wheat sheaf near Spica [67,195]
      strokeSmooth(ctx, [[128,136],[98,164],[67,195]], 5.5, "rgba(229, 198, 128, 0.40)");
      hatchFur(ctx, 67, 195, -14, 10, 5, 10, "rgba(229, 198, 128, 0.65)");
      ctx.save();
      ctx.fillStyle = "rgba(196, 224, 255, 0.42)";
      ctx.beginPath();
      ctx.arc(140, 114, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      starAura(ctx, 67, 195, 22, "rgba(170, 214, 255, 0.40)");
    },

    Sco(ctx) {
      const scorp = celestialFill(ctx, 56, 48, 206, 204, false);
      // Giant armored thorax & carapace around Antares [155,91]
      washPoly(ctx, [[168,72],[184,88],[156,126],[134,112],[144,82]], scorp, "rgba(140,185,245,0.34)");
      // Dual curved claws/pincers reaching up-right to [204,48] & [193,67]
      strokeSmooth(ctx, [[174,78],[192,52],[204,48]], 5.2, "rgba(182, 214, 255, 0.45)");
      strokeSmooth(ctx, [[176,84],[202,76],[193,67]], 4.8, "rgba(182, 214, 255, 0.42)");
      // Segmented legs on both flanks
      hatchFur(ctx, 142, 98, -18, 10, 3, 18);
      hatchFur(ctx, 166, 108, 16, 14, 3, 18);
      // Sweeping segmented tail down to [98,203] and curling up to barbed stinger [56,179]
      strokeSmooth(ctx, [[146,118],[125,142],[98,203],[67,165],[56,179]], 6.0, "rgba(154, 198, 245, 0.38)");
      strokeSmooth(ctx, [[67,165],[56,179]], 2.5, "rgba(229, 198, 128, 0.72)");
      starAura(ctx, 155, 91, 22, "rgba(255, 142, 108, 0.38)");
    },

    Sgr(ctx) {
      const arch = celestialFill(ctx, 48, 84, 192, 178, true);
      // Equine lower torso [48,153]..[150,152] & upright Centaur archer torso/cape [122,94]
      washPoly(ctx, [[48,153],[74,126],[136,128],[158,158],[110,168],[62,166]], arch, "rgba(223,188,114,0.30)");
      washPoly(ctx, [[106,128],[116,84],[142,88],[146,128]], celestialFill(ctx, 106, 84, 148, 132, false));
      // Drawn golden bow & arrow aimed right toward Scorpius
      strokeSmooth(ctx, [[159,86],[184,118],[181,151]], 3.0, "rgba(229, 198, 128, 0.74)");
      strokeSmooth(ctx, [[118,108],[198,118]], 2.0, "rgba(222, 238, 255, 0.72)");
      strokeSmooth(ctx, [[70,100],[108,92],[118,128]], 5.5, "rgba(164, 204, 250, 0.30)");
      strokeSmooth(ctx, [[148,156],[172,188]], 5.5, "rgba(223, 188, 114, 0.36)");
      strokeSmooth(ctx, [[58,162],[52,194]], 5.5, "rgba(164, 204, 250, 0.32)");
    },

    CMa(ctx) {
      const hound = celestialFill(ctx, 54, 62, 208, 204, false);
      // Head/ears/muzzle around Sirius [150,62]->[208,78]
      washPoly(ctx, [[132,58],[162,56],[208,78],[198,90],[152,88]], hound, "rgba(140,188,248,0.34)");
      // Collar gleaming at Sirius [150,62]
      strokeSmooth(ctx, [[142,74],[164,66]], 4.0, "rgba(229, 198, 128, 0.68)");
      // Arching slender greyhound chest & torso to [91,168]
      washPoly(ctx, [[144,78],[164,92],[122,168],[91,168],[86,144],[122,102]], hound);
      // Bounding hind legs [54,202] & [115,196] + leaping forepaws
      strokeSmooth(ctx, [[96,162],[54,202]], 6.0, "rgba(164, 204, 250, 0.36)");
      strokeSmooth(ctx, [[112,162],[115,196]], 6.0, "rgba(164, 204, 250, 0.36)");
      strokeSmooth(ctx, [[154,96],[190,118]], 5.0, "rgba(164, 204, 250, 0.34)");
      starAura(ctx, 150, 62, 26, "rgba(182, 224, 255, 0.45)");
    },

    Cru(ctx) {
      // Ornate celestial golden & silver Southern Cross compass medallion
      starAura(ctx, 128, 126, 54, "rgba(130, 178, 245, 0.24)");
      washPoly(ctx, [[125,74],[136,120],[168,110],[138,136],[136,196],[122,138],[82,130],[120,120]], celestialFill(ctx, 82, 74, 168, 196, true), "rgba(229,198,128,0.36)");
      ctx.save();
      ctx.strokeStyle = "rgba(229, 198, 128, 0.56)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(128, 126, 32, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    },

    Peg(ctx) {
      const sky = celestialFill(ctx, 48, 56, 186, 178, false);
      // Great Square equine body [176,170]-[174,70]-[64,61]-[48,169]
      washPoly(ctx, [[64,66],[172,72],[176,164],[52,164]], sky, "rgba(140,185,245,0.32)");
      // Dramatic feathered wings rising diagonally from shoulders
      washPoly(ctx, [[122,102],[158,34],[206,42],[184,84],[144,116]], "rgba(196, 224, 255, 0.30)");
      hatchFur(ctx, 152, 62, 24, -14, 5, 12);
      // Arched stallion neck & head stretching lower-right & galloping forelegs
      washPoly(ctx, [[168,134],[212,146],[224,168],[204,174],[170,164]], sky);
      strokeSmooth(ctx, [[64,158],[46,198]], 6.0, "rgba(164, 204, 250, 0.32)");
      strokeSmooth(ctx, [[168,164],[148,202]], 6.0, "rgba(164, 204, 250, 0.32)");
    },

    Per(ctx) {
      const hero = celestialFill(ctx, 88, 60, 178, 210, false);
      // Upright striding hero torso & billowing cloak along [146,78]..[128,101]..[147,154]..[90,208]
      washPoly(ctx, [[116,96],[144,100],[150,152],[118,154]], hero, "rgba(140,185,245,0.32)");
      washPoly(ctx, [[118,98],[82,118],[76,162],[118,148]], "rgba(164, 174, 232, 0.24)");
      // Winged helmet & raised curved sword
      ctx.save();
      ctx.fillStyle = "rgba(196, 224, 255, 0.42)";
      ctx.beginPath();
      ctx.arc(136, 80, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      strokeSmooth(ctx, [[144,96],[166,74],[174,46]], 4.0, "rgba(229, 198, 128, 0.65)");
      // Striding legs & Gorgon shield near [90,208]
      strokeSmooth(ctx, [[144,152],[168,198]], 6.0, "rgba(164, 204, 250, 0.34)");
      strokeSmooth(ctx, [[122,152],[96,204]], 6.0, "rgba(164, 204, 250, 0.34)");
      ctx.save();
      ctx.fillStyle = "rgba(229, 198, 128, 0.28)";
      ctx.beginPath();
      ctx.arc(90, 196, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    },

    Ari(ctx) {
      const gold = celestialFill(ctx, 76, 80, 164, 172, true);
      // Golden-fleece Ram body & wool curls along [86,83]..[156,165]
      washPoly(ctx, [[82,92],[122,84],[152,124],[158,162],[122,158],[82,126]], gold, "rgba(229,198,128,0.34)");
      // Spiral horn curving around head
      ctx.save();
      ctx.strokeStyle = "rgba(229, 208, 146, 0.72)";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(146, 134, 15, 0.2, Math.PI * 1.75);
      ctx.stroke();
      ctx.restore();
      hatchFur(ctx, 108, 114, 14, 10, 4, 10, "rgba(229, 214, 172, 0.45)");
    },

    Lib(ctx) {
      const gold = celestialFill(ctx, 64, 62, 172, 208, true);
      // Central balance pillar & beam [68,115]-[107,66]-[164,125] -> base [136,208]
      strokeSmooth(ctx, [[107,66],[136,208]], 4.0, "rgba(229, 198, 128, 0.62)");
      strokeSmooth(ctx, [[68,115],[107,66],[164,125]], 3.0, "rgba(229, 198, 128, 0.68)");
      strokeSmooth(ctx, [[112,208],[160,208]], 4.5, "rgba(229, 198, 128, 0.62)");
      // Two glowing scale pans suspended by chains
      strokeSmooth(ctx, [[68,115],[54,152],[84,152],[68,115]], 1.4, "rgba(205, 228, 255, 0.56)");
      strokeSmooth(ctx, [[164,125],[148,162],[180,162],[164,125]], 1.4, "rgba(205, 228, 255, 0.56)");
      washPoly(ctx, [[50,152],[88,152],[78,164],[58,164]], gold);
      washPoly(ctx, [[144,162],[184,162],[174,174],[154,174]], gold);
    },

    Aqr(ctx) {
      const sky = celestialFill(ctx, 54, 96, 208, 168, false);
      // Water-Bearer shoulders & tilted amphora urn near [141,101]..[109,110]
      washPoly(ctx, [[106,96],[146,94],[152,134],[116,136]], sky, "rgba(130,175,245,0.30)");
      washPoly(ctx, [[184,116],[208,130],[200,152],[176,136]], celestialFill(ctx, 176, 116, 208, 152, true));
      // Flowing wavy streams pouring across [54,159]
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.strokeStyle = "rgba(136, 212, 255, 0.52)";
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(176, 144 + i * 5);
        ctx.bezierCurveTo(138, 168 + i * 6, 98, 134 + i * 6, 54, 159 + i * 7);
        ctx.stroke();
        ctx.restore();
      }
    },

    Psc(ctx) {
      const aqua = celestialFill(ctx, 60, 48, 204, 180, false);
      // Ribbon knotted at [62,178] tying two curved Fish near [202,92] and [163,48]
      strokeSmooth(ctx, [[194,96],[150,143],[62,178],[114,112],[160,54]], 2.2, "rgba(229, 198, 128, 0.52)");
      washPoly(ctx, [[182,88],[204,80],[220,94],[200,108],[180,100]], aqua, "rgba(130,185,248,0.34)");
      washPoly(ctx, [[150,46],[168,36],[184,50],[166,64],[148,56]], aqua, "rgba(130,185,248,0.34)");
      starAura(ctx, 62, 178, 16, "rgba(229, 198, 128, 0.36)");
    },

    Cnc(ctx) {
      const crab = celestialFill(ctx, 76, 58, 206, 208, true);
      // Giant crab carapace at [118,99]
      washPoly(ctx, [[94,92],[122,80],[148,96],[142,126],[104,126]], crab, "rgba(229,198,128,0.34)");
      // Dual raised pincers around [123,59]
      strokeSmooth(ctx, [[110,84],[106,60],[120,52]], 4.8, "rgba(229, 198, 128, 0.56)");
      strokeSmooth(ctx, [[132,86],[144,62],[132,54]], 4.8, "rgba(229, 198, 128, 0.56)");
      // Sprawling legs to [204,208] and [77,175]
      strokeSmooth(ctx, [[140,120],[176,158],[204,208]], 5.0, "rgba(164, 204, 250, 0.36)");
      strokeSmooth(ctx, [[106,120],[88,148],[77,175]], 5.0, "rgba(164, 204, 250, 0.36)");
      starAura(ctx, 118, 99, 20, "rgba(220, 236, 255, 0.34)");
    },

    Cap(ctx) {
      const goat = celestialFill(ctx, 48, 96, 196, 178, true);
      // Horned mountain goat head & forebody right [168,105] curling into scaly mermaid tail left [127,175]->[48,127]
      washPoly(ctx, [[136,104],[174,98],[194,116],[174,136],[136,144]], goat, "rgba(223,188,114,0.30)");
      strokeSmooth(ctx, [[168,100],[182,76],[164,66]], 4.2, "rgba(229, 198, 128, 0.65)");
      washPoly(ctx, [[136,136],[127,175],[86,162],[48,127],[64,112],[72,134],[118,144]], celestialFill(ctx, 48, 112, 138, 178, false));
      strokeSmooth(ctx, [[164,134],[174,168]], 5.0, "rgba(229, 198, 128, 0.42)");
    },

    Boo(ctx) {
      const herd = celestialFill(ctx, 88, 48, 166, 196, false);
      // Upright striding Herdsman torso [90,48]..[129,64]..[110,140] -> Arcturus [156,194]
      washPoly(ctx, [[90,56],[132,64],[144,126],[104,136]], herd, "rgba(140,185,245,0.32)");
      // Shepherd's staff & sickle held left-high
      strokeSmooth(ctx, [[98,106],[72,46],[62,48]], 3.2, "rgba(229, 198, 128, 0.65)");
      strokeSmooth(ctx, [[138,124],[156,194]], 6.0, "rgba(229, 198, 128, 0.36)");
      strokeSmooth(ctx, [[110,136],[96,192]], 6.0, "rgba(164, 204, 250, 0.34)");
      ctx.save();
      ctx.fillStyle = "rgba(196, 224, 255, 0.42)";
      ctx.beginPath();
      ctx.arc(110, 44, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      starAura(ctx, 156, 194, 24, "rgba(255, 182, 112, 0.40)");
    },
  };

  function getSprite(conId) {
    if (_spriteCache.has(conId)) return _spriteCache.get(conId);
    const canvas = createCanvas();
    const ctx = canvas.getContext("2d");
    if (ctx) {
      const painter = PAINTERS[conId];
      if (painter) {
        painter(ctx);
      } else if (artEntry(conId)) {
        starAura(ctx, HALF, HALF, 76, "rgba(130, 178, 245, 0.30)");
      } else {
        _spriteCache.set(conId, null); // no art for this constellation: draw only its lines
        return null;
      }
    }
    _spriteCache.set(conId, canvas);
    return canvas;
  }


  // ---------------------------------------------------------------------------
  // Real artwork: Johan Meuris (Jomejome) for Stellarium, Free Art License 1.3.
  // Images are grayscale WebP line art; tint + alpha are generated here.
  // Anchors (3 per image) come from assets/constellations/art-index.js.
  // ---------------------------------------------------------------------------
  const ART_CREDIT_VI = "Hình chòm sao: Johan Meuris / Stellarium — Free Art License 1.3";
  const ART_CREDIT_EN = "Constellation art: Johan Meuris / Stellarium — Free Art License 1.3";
  const _art = new Map(); // id -> {status, sprite, t0, waiters, sx}
  let _artInflight = 0;
  const _artQueue = [];
  const IS_COARSE = (() => { try { return global.matchMedia && global.matchMedia("(pointer:coarse)").matches; } catch (e) { return false; } })();

  function artEntry(id) {
    const idx = global.SkyConstellationArtIndex;
    return idx && idx[id] ? idx[id] : null;
  }

  function buildArtSprite(img, ent) {
    const maxS = IS_COARSE ? 384 : 512;
    const W = Math.max(8, Math.round(Math.min(ent.w, maxS)));
    const H = Math.max(8, Math.round(W * ent.h / ent.w));
    const src = document.createElement("canvas");
    src.width = W; src.height = H;
    const sctx = src.getContext("2d", { willReadFrequently: true });
    sctx.drawImage(img, 0, 0, W, H);
    const data = sctx.getImageData(0, 0, W, H); // throws when canvas is tainted (file://)
    const px = data.data;
    const top = [233, 215, 168], bot = [175, 200, 240];
    // Stellarium art is dim line art (strokes rarely exceed ~50% grey): normalise to the
    // 99.5th-percentile luminance so the strokes reach full strength on every figure.
    const hist = new Uint32Array(256);
    for (let i = 0; i < px.length; i += 4) hist[px[i]]++;
    let acc = 0, pRef = 255;
    const target = (px.length / 4) * 0.005;
    for (let v = 255; v > 0; v--) { acc += hist[v]; if (acc >= target) { pRef = v; break; } }
    const norm = 1 / Math.max(48, pRef);
    for (let y = 0; y < H; y++) {
      const k = y / (H - 1);
      const cr = top[0] + (bot[0] - top[0]) * k;
      const cg = top[1] + (bot[1] - top[1]) * k;
      const cb = top[2] + (bot[2] - top[2]) * k;
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const L = Math.min(1, px[i] * norm);
        px[i] = cr; px[i + 1] = cg; px[i + 2] = cb;
        px[i + 3] = Math.min(1, Math.pow(L, 2.0) * 1.15) * 255;
      }
    }
    sctx.putImageData(data, 0, 0);
    const out = document.createElement("canvas");
    out.width = W; out.height = H;
    const octx = out.getContext("2d");
    // soft glow: 1/8-scale copy upscaled beneath the sharp layer
    const small = document.createElement("canvas");
    small.width = Math.max(2, W >> 3); small.height = Math.max(2, H >> 3);
    const smctx = small.getContext("2d");
    smctx.imageSmoothingEnabled = true;
    smctx.drawImage(src, 0, 0, small.width, small.height);
    octx.imageSmoothingEnabled = true;
    octx.globalAlpha = 0.55;
    octx.drawImage(small, 0, 0, W, H);
    octx.globalAlpha = 1;
    octx.drawImage(src, 0, 0);
    out._sx = W / ent.w;
    return out;
  }

  function pumpArtQueue() {
    while (_artInflight < 4 && _artQueue.length) {
      const id = _artQueue.shift();
      const st = _art.get(id);
      const ent = artEntry(id);
      if (!st || !ent) continue;
      _artInflight++;
      const img = new Image();
      img.onload = () => {
        _artInflight--;
        try {
          st.sprite = buildArtSprite(img, ent);
          st.status = "ready";
          st.t0 = performance.now();
        } catch (e) {
          st.status = "error";
        }
        const w = st.waiters.splice(0);
        w.forEach((fn) => { try { fn(st); } catch (e) { /* ignore */ } });
        pumpArtQueue();
      };
      img.onerror = () => {
        _artInflight--;
        st.status = "error";
        st.waiters.splice(0);
        pumpArtQueue();
      };
      img.src = "./assets/constellations/" + ent.f;
    }
  }

  function requestArt(id, waiter) {
    const ent = artEntry(id);
    if (!ent) return null;
    let st = _art.get(id);
    if (!st) {
      st = { status: "loading", sprite: null, t0: 0, waiters: [] };
      _art.set(id, st);
      _artQueue.push(id);
      pumpArtQueue();
    }
    if (waiter && st.status === "loading") st.waiters.push(waiter);
    return st;
  }

  // Solve affine (x,y)->(X,Y) from three point pairs; returns [a,b,c,d,e,f] for ctx.transform.
  function solveAffine(s, t) {
    const [x1, y1] = s[0], [x2, y2] = s[1], [x3, y3] = s[2];
    const [X1, Y1] = t[0], [X2, Y2] = t[1], [X3, Y3] = t[2];
    const den = x1 * (y2 - y3) + x2 * (y3 - y1) + x3 * (y1 - y2);
    if (!Number.isFinite(den) || Math.abs(den) < 1e-9) return null;
    const a = (X1 * (y2 - y3) + X2 * (y3 - y1) + X3 * (y1 - y2)) / den;
    const c = (X1 * (x3 - x2) + X2 * (x1 - x3) + X3 * (x2 - x1)) / den;
    const e = (X1 * (x2 * y3 - x3 * y2) + X2 * (x3 * y1 - x1 * y3) + X3 * (x1 * y2 - x2 * y1)) / den;
    const b = (Y1 * (y2 - y3) + Y2 * (y3 - y1) + Y3 * (y1 - y2)) / den;
    const d = (Y1 * (x3 - x2) + Y2 * (x1 - x3) + Y3 * (x2 - x1)) / den;
    const f = (Y1 * (x2 * y3 - x3 * y2) + Y2 * (x3 * y1 - x1 * y3) + Y3 * (x1 * y2 - x2 * y1)) / den;
    return [a, b, c, d, e, f];
  }

  function drawArtOnSky(ctx, con, projectFn, opts) {
    const ent = artEntry(con.id);
    if (!ent) return false;
    const st0 = _art.get(con.id);
    if (st0 && st0.status === "error") return false;
    // project the anchors first: only constellations with all anchors visible trigger a download
    const proj = [];
    let below = false;
    for (let i = 0; i < 3; i++) {
      const p = projectFn(ent.a[i][2], ent.a[i][3]);
      if (!p || !p.visible) return true;
      if (i === 0) below = Boolean(p.below);
      proj.push(p);
    }
    const st = requestArt(con.id);
    if (!st || st.status === "error") return false;
    if (st.status !== "ready") return true; // loading: draw nothing yet
    const cw = (opts && opts.cw) || 430;
    const sx = st.sprite._sx;
    const src = [], dst = [];
    for (let i = 0; i < 3; i++) {
      src.push([ent.a[i][0] * sx, ent.a[i][1] * sx]);
      dst.push([proj[i].x, proj[i].y]);
    }
    const m = solveAffine(src, dst);
    if (!m) return true;
    const [a, b, c, d, e, f] = m;
    if (!Number.isFinite(a + b + c + d + e + f) || Math.abs(a * d - b * c) < 1e-4) return true;
    const spanPx = Math.hypot(a, b) * st.sprite.width;
    const spanPy = Math.hypot(c, d) * st.sprite.height;
    const span = Math.max(spanPx, spanPy);
    if (span > cw * 8) return true;
    const chv = (opts && opts.ch) || 900;
    const SW = st.sprite.width, SH = st.sprite.height;
    const bx = [e, a * SW + e, c * SH + e, a * SW + c * SH + e], by = [f, b * SW + f, d * SH + f, b * SW + d * SH + f];
    if (Math.max(...bx) < 0 || Math.min(...bx) > cw || Math.max(...by) < 0 || Math.min(...by) > chv) return true;
    const isLocked = Boolean(opts && opts.isLocked);
    const zoomBoost = Math.max(0, Math.min(1, (opts && opts.zoomBoost) || 0));
    let alpha = below && !isLocked ? 0.04 : (0.07 + 0.04 * zoomBoost);
    if (isLocked) alpha = 0.68;
    if (opts && opts.spot) alpha = 0.78;
    if (opts && opts.ghost) alpha *= 0.45;
    alpha *= Math.min(1, span / 40);
    alpha *= Math.min(1, (performance.now() - st.t0) / 450);
    if (alpha < 0.01) return true;
    ctx.save();
    ctx.globalAlpha = Math.min(0.95, alpha) * ((opts && opts.alphaMul != null) ? opts.alphaMul : 1);
    ctx.transform(a, b, c, d, e, f);
    ctx.drawImage(st.sprite, 0, 0);
    ctx.restore();
    return true;
  }

  function renderArtPreview(ctx, con, w, h, st, ent) {
    const frame = computeConstellationFrame(con);
    if (!frame) return;
    const C = raDecToVec(frame.p0.ra, frame.p0.dec);
    const r0 = frame.p0.ra * DEG, d0 = frame.p0.dec * DEG;
    const E = norm3([-Math.sin(r0), Math.cos(r0), 0]);
    const N = norm3([-Math.sin(d0) * Math.cos(r0), -Math.sin(d0) * Math.sin(r0), Math.cos(d0)]);
    // tangent-plane "sky view" coordinates in degrees: x to the right (east left), y down (north up)
    const tp = (ra, dec) => {
      const v = raDecToVec(ra, dec);
      const den = Math.max(0.15, dot3(v, C));
      return [-dot3(v, E) / den / DEG, -dot3(v, N) / den / DEG];
    };
    const sx = st.sprite._sx;
    const src = ent.a.map((an) => [an[0] * sx, an[1] * sx]);
    const tgt = ent.a.map((an) => tp(an[2], an[3]));
    const m = solveAffine(src, tgt);
    if (!m) return;
    const SW = st.sprite.width, SH = st.sprite.height;
    const ap = (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
    const pts = [ap(0, 0), ap(SW, 0), ap(0, SH), ap(SW, SH)];
    const linePts = [];
    (con.lines || []).forEach((seg) => seg.forEach((pt) => linePts.push(tp(pt[0], pt[1]))));
    const all = pts.concat(linePts);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    all.forEach(([x, y]) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); });
    const bw = Math.max(1e-3, x1 - x0), bh = Math.max(1e-3, y1 - y0);
    const k = Math.min(w * 0.88 / bw, h * 0.88 / bh);
    const ox = w / 2 - (x0 + bw / 2) * k, oy = h / 2 - (y0 + bh / 2) * k;
    ctx.save();
    ctx.globalAlpha = 0.95;
    ctx.setTransform(m[0] * k, m[1] * k, m[2] * k, m[3] * k, m[4] * k + ox, m[5] * k + oy);
    ctx.drawImage(st.sprite, 0, 0);
    ctx.drawImage(st.sprite, 0, 0); // preview sits on a dark card: stack once for weight
    ctx.restore();
    // star lines + nodes on top
    const P = (pt) => { const t = tp(pt[0], pt[1]); return [t[0] * k + ox, t[1] * k + oy]; };
    ctx.save();
    ctx.strokeStyle = "rgba(223, 188, 114, 0.72)";
    ctx.lineWidth = 1.3;
    const drawn = [];
    (con.lines || []).forEach((seg) => {
      ctx.beginPath();
      seg.forEach((pt, i) => { const xy = P(pt); drawn.push(xy); if (i === 0) ctx.moveTo(xy[0], xy[1]); else ctx.lineTo(xy[0], xy[1]); });
      ctx.stroke();
    });
    drawn.forEach(([px, py]) => {
      const sg = ctx.createRadialGradient(px, py, 0, px, py, 5.5);
      sg.addColorStop(0, "rgba(255, 252, 240, 0.98)");
      sg.addColorStop(0.45, "rgba(229, 198, 128, 0.55)");
      sg.addColorStop(1, "rgba(229, 198, 128, 0)");
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.arc(px, py, 5.5, 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
  }

  function getArtCredit(isEn) { return isEn ? ART_CREDIT_EN : ART_CREDIT_VI; }

  function drawOnSky(ctx, con, projectFn, opts) {
    if (!ctx || !con || !projectFn) return;
    if (drawArtOnSky(ctx, con, projectFn, opts)) return;
    const frame = computeConstellationFrame(con);
    if (!frame) return;

    const p0 = projectFn(frame.p0.ra, frame.p0.dec);
    const p1 = projectFn(frame.p1.ra, frame.p1.dec);
    const p2 = projectFn(frame.p2.ra, frame.p2.dec);
    if (!p0 || !p1 || !p2 || !p0.visible || !p1.visible || !p2.visible) return;

    const cw = (opts && opts.cw) || 430;
    const d1 = Math.hypot(p1.x - p0.x, p1.y - p0.y);
    const d2 = Math.hypot(p2.x - p0.x, p2.y - p0.y);
    if (d1 < 6 || d2 < 6 || d1 > cw * 2.2 || d2 > cw * 2.2) return;

    const a = (p1.x - p0.x) / UNIT_PX;
    const b = (p1.y - p0.y) / UNIT_PX;
    const c = (p0.x - p2.x) / UNIT_PX;
    const d = (p0.y - p2.y) / UNIT_PX;
    const det = a * d - b * c;
    if (!Number.isFinite(det) || Math.abs(det) < 1e-4) return;

    const e = p0.x - a * HALF - c * HALF;
    const f = p0.y - b * HALF - d * HALF;

    const isLocked = Boolean(opts && opts.isLocked);
    const below = Boolean(p0.below);
    const zoomBoost = Math.max(0, Math.min(1, (opts && opts.zoomBoost) || 0));
    let alpha = below && !isLocked ? 0.04 : (0.09 + zoomBoost * 0.05);
    if (isLocked) alpha = 0.90;
    if (opts && opts.spot) alpha = 0.95;
    if (opts && opts.ghost) alpha *= 0.45;

    const sprite = getSprite(con.id);
    if (!sprite) return;
    ctx.save();
    ctx.globalAlpha = Math.max(0.03, Math.min(0.95, alpha)) * ((opts && opts.alphaMul != null) ? opts.alphaMul : 1);
    ctx.transform(a, b, c, d, e, f);
    ctx.drawImage(sprite, 0, 0, SPRITE_SIZE, SPRITE_SIZE);
    ctx.restore();
  }

  function renderPreviewCanvas(con, canvasEl) {
    if (!con || !canvasEl) return;
    const ctx = canvasEl.getContext("2d");
    if (!ctx) return;
    const w = canvasEl.width || 320;
    const h = canvasEl.height || 170;

    ctx.clearRect(0, 0, w, h);
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 8, w * 0.5, h * 0.5, w * 0.72);
    bg.addColorStop(0, "#10213E");
    bg.addColorStop(0.65, "#070E1E");
    bg.addColorStop(1, "#040812");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle background starlight
    for (let i = 0; i < 28; i++) {
      const sx = ((i * 97 + (con.id.charCodeAt(0) * 19)) % 991) / 991 * w;
      const sy = ((i * 53 + (con.id.charCodeAt(1) * 31)) % 977) / 977 * h;
      ctx.fillStyle = `rgba(244, 240, 232, ${0.18 + (i % 4) * 0.14})`;
      ctx.fillRect(sx, sy, 1.4, 1.4);
    }

    const artEnt = artEntry(con.id);
    if (artEnt) {
      canvasEl._artCon = con.id;
      const st = requestArt(con.id, () => {
        if (canvasEl._artCon === con.id && canvasEl.isConnected) renderPreviewCanvas(con, canvasEl);
      });
      if (st && st.status === "ready") { renderArtPreview(ctx, con, w, h, st, artEnt); return; }
    }
    const frame = computeConstellationFrame(con);
    if (!frame) return;
    const size = Math.min(w * 0.84, h * 0.94);
    const ox = (w - size) * 0.5;
    const oy = (h - size) * 0.5;
    const scale = size / SPRITE_SIZE;

    const sprite = getSprite(con.id);
    if (sprite) {
      ctx.save();
      ctx.globalAlpha = 0.94;
      ctx.drawImage(sprite, ox, oy, size, size);
      ctx.restore();
    }

    // Project star lines & star nodes identically into preview box
    const C = raDecToVec(frame.p0.ra, frame.p0.dec);
    const r0 = frame.p0.ra * DEG;
    const d0 = frame.p0.dec * DEG;
    const E = norm3([-Math.sin(r0), Math.cos(r0), 0]);
    const N = norm3([-Math.sin(d0) * Math.cos(r0), -Math.sin(d0) * Math.sin(r0), Math.cos(d0)]);
    const projPt = (ra, dec) => {
      const v = raDecToVec(ra, dec);
      const denom = Math.max(0.15, dot3(v, C));
      const u = -dot3(v, E) / denom / DEG;
      const vv = -dot3(v, N) / denom / DEG;
      const px = HALF + (u / frame.spanDeg) * UNIT_PX;
      const py = HALF + (vv / frame.spanDeg) * UNIT_PX;
      return [ox + px * scale, oy + py * scale];
    };

    ctx.save();
    ctx.strokeStyle = "rgba(223, 188, 114, 0.72)";
    ctx.lineWidth = 1.3;
    const drawnStars = [];
    (con.lines || []).forEach((seg) => {
      ctx.beginPath();
      seg.forEach((pt, idx) => {
        const xy = projPt(pt[0], pt[1]);
        drawnStars.push(xy);
        if (idx === 0) ctx.moveTo(xy[0], xy[1]);
        else ctx.lineTo(xy[0], xy[1]);
      });
      ctx.stroke();
    });

    drawnStars.forEach(([sx, sy]) => {
      const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, 5.5);
      sg.addColorStop(0, "rgba(255, 252, 240, 0.98)");
      sg.addColorStop(0.45, "rgba(229, 198, 128, 0.55)");
      sg.addColorStop(1, "rgba(229, 198, 128, 0)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, sy, 5.5, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function getMythMeta(conId) {
    return MYTH_META[conId] || {
      figureVi: "Hình tượng thần thoại cổ đại",
      figureEn: "Classical celestial mythology figure",
      aliases: "",
      mythVi: "Các đường nối sao kết hợp thành hình tượng thần thoại trên thiên cầu.",
      mythEn: "Traditional celestial asterism connecting bright guide stars.",
    };
  }

  global.SkyConstellationArt = {
    computeConstellationFrame,
    drawOnSky,
    renderPreviewCanvas,
    getMythMeta,
    getArtCredit,
    requestArt,
    getSpriteIds: () => Object.keys(MYTH_META),
  };
})(window);
