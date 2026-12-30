/* SKY-229 D: the story of the Self-healing station. Original text, written for the ear; vi[i] and en[i] say the same.
   cam / set / view / wall / do tell the station what to show. What the runs say here is checked by tests/ship-heal.test.mjs. */
(function (root) {
  "use strict";
  const L = (vi, en) => ({ vi, en });
  const chapters = [
    {
      id: "drums", cam: "temple", set: "site", view: "all",
      title: L("Ngôi đền không dùng vữa", "A temple with no mortar"),
      src: L("Manolis Korres, From Pentelicon to the Parthenon, 1995", "Manolis Korres, From Pentelicon to the Parthenon, 1995"),
      vi: [
        "Hơn hai nghìn bốn trăm năm trước, người Athens dựng đền Parthenon bằng đá cẩm thạch lấy từ núi Pentelicon.",
        "Giữa các khối đá của tường và cột không hề có vữa.",
        "Thợ mài mặt đá phẳng đến mức hai khối đặt lên nhau gần như không còn khe hở.",
        "Cột không phải một thân đá liền. Nó là nhiều khúc hình trống xếp chồng lên nhau.",
        "Khi đất rung, các khúc cột được phép lắc và trượt một chút, rồi phần lớn ngồi lại vị trí cũ.",
        "Họ không cố làm một thứ không bao giờ động đậy. Họ làm một thứ động đậy mà không vỡ.",
      ],
      en: [
        "More than two thousand four hundred years ago, the Athenians built the Parthenon from the marble of Mount Pentelicon.",
        "There is no mortar between the stones of its walls and columns.",
        "The masons ground the faces so flat that two stones set together leave almost no gap.",
        "A column is not a single shaft. It is a stack of drums, one on top of another.",
        "When the ground shakes, the drums may rock and slide a little, and most of them settle back where they were.",
        "The builders did not try to make something that never moves. They made something that moves without breaking.",
      ],
    },
    {
      id: "pin", cam: "drum", set: "site", view: "drum",
      title: L("Chiếc chốt gỗ ở giữa cột", "The wooden pin inside the column"),
      src: L("Konstantinidis và Makris, Seismic response analysis of multidrum classical columns, 2005", "Konstantinidis and Makris, Seismic response analysis of multidrum classical columns, 2005"),
      vi: [
        "Nhấc một khúc cột lên, ta thấy ở giữa có một lỗ vuông.",
        "Trong lỗ là một khối gỗ, và giữa khối gỗ cắm một chiếc chốt tròn.",
        "Chốt giúp thợ đặt khúc trên đúng tâm khúc dưới, và có thể xoay nó để mài cho khít.",
        "Mặt tiếp xúc được làm khéo: vành ngoài mài thật phẳng, phần giữa lõm xuống một chút, để đá chỉ tì lên vành.",
        "Các nhà khoa học đã đặt mô hình cột thu nhỏ lên bàn rung. Cột lắc rất dữ mà nhiều lần vẫn đứng.",
        "Họ cũng thấy rằng chỉ cần đổi đôi chút nhịp rung, số phận của cột có thể khác hẳn.",
      ],
      en: [
        "Lift one drum and there is a square hole in the middle.",
        "In the hole sits a block of wood, and in the block stands a round pin.",
        "The pin let the masons set the upper drum true on the lower one, and turn it to grind the faces together.",
        "The joint is cleverly worked: an outer rim ground very flat, and the middle cut slightly low, so that stone bears only on the rim.",
        "Scientists have put scale models of such columns on shaking tables. The columns rocked wildly and often stayed standing.",
        "They also found that a small change in the rhythm of the shaking could decide the column's fate quite differently.",
      ],
    },
    {
      id: "clamp", cam: "clamp", set: "site", view: "clamp",
      title: L("Sắt bọc trong chì", "Iron wrapped in lead"),
      src: L("Vangelatos và cộng sự, Acta IMEKO, 2021", "Vangelatos and others, Acta IMEKO, 2021"),
      vi: [
        "Các khối tường được nối với nhau bằng những chiếc đai sắt hình chữ đôi T.",
        "Thợ đục rãnh vào đá, đặt đai vào, rồi rót chì nóng chảy lấp kín quanh nó.",
        "Chì mềm hơn cả sắt lẫn đá, nên khi có rung động, chì biến dạng trước.",
        "Chì còn che không cho nước và không khí chạm vào sắt.",
        "Đầu thế kỷ hai mươi, có những người sửa đền dùng đai sắt trần. Sắt gỉ, nở ra, và làm nứt chính những khối đá nó phải giữ.",
        "Ngày nay đội trùng tu thay chúng bằng titan, kim loại hầu như không gỉ.",
      ],
      en: [
        "The blocks of the walls were tied to one another with iron clamps shaped like a double letter T.",
        "A mason cut a channel into the stone, laid the clamp in it, and poured molten lead around it.",
        "Lead is softer than both the iron and the stone, so when things shake, the lead gives way first.",
        "The lead also keeps water and air away from the iron.",
        "Early in the twentieth century some repairers used bare iron. It rusted, swelled, and cracked the very stones it was meant to hold.",
        "Today the restorers replace those clamps with titanium, a metal that hardly corrodes at all.",
      ],
    },
    {
      id: "lime", cam: "mortar", set: "site", view: "lime",
      title: L("Vữa La Mã tự vá mình", "Roman mortar that mends itself"),
      src: L("Seymour, Maragh, Sabatini, Di Tommaso, Weaver và Masic, Science Advances, 2023", "Seymour, Maragh, Sabatini, Di Tommaso, Weaver and Masic, Science Advances, 2023"),
      vi: [
        "Vài thế kỷ sau, người La Mã đi một con đường khác: họ dùng vữa, và vữa của họ rất bền.",
        "Trong bê tông La Mã còn những cục vôi trắng nhỏ, từng bị coi là do trộn ẩu.",
        "Một nhóm nghiên cứu cho rằng đó là dấu vết của cách trộn nóng bằng vôi sống.",
        "Khi vết nứt chạy qua một cục vôi và nước lọt vào, vôi tan ra rồi kết lại thành đá, lấp vết nứt.",
        "Trong phòng thí nghiệm, mẫu làm theo cách ấy sau khoảng hai tuần đã không còn cho nước chảy qua.",
        "Ý tưởng ấy còn nguyên giá trị: giấu sẵn thuốc chữa bên trong vật liệu, chờ vết thương gọi nó dậy.",
      ],
      en: [
        "Some centuries later the Romans took another road: they used mortar, and their mortar lasted.",
        "Roman concrete still holds small white lumps of lime, once thought to be a sign of careless mixing.",
        "One research team argues that they are the mark of hot mixing with quicklime.",
        "When a crack runs through such a lump and water gets in, the lime dissolves and hardens again, filling the crack.",
        "In the laboratory, samples made this way stopped letting water through after about two weeks.",
        "The idea is still fresh: hide the medicine inside the material, and let the wound call it out.",
      ],
    },
    {
      id: "strike", cam: "compare", set: "wall", wall: 3, do: "fire",
      title: L("Một viên đạn, ba bức vách", "One pellet, three walls"),
      src: L("Silling, Journal of the Mechanics and Physics of Solids, 2000; Dyskin và Estrin, topological interlocking", "Silling, Journal of the Mechanics and Physics of Solids, 2000; Dyskin and Estrin on topological interlocking"),
      vi: [
        "Giờ hãy đem bài học ấy lên vỏ tàu, và thử bằng phép tính.",
        "Ta cắt ngang ba bức vách gốm: một tấm liền, một hàng khối khớp xếp khô, và hàng khối có mạch kim loại mềm.",
        "Các mặt khớp uốn lượn như mảnh ghép hình, để không khối nào tuột ra được.",
        "Máy tính coi vách là hàng vạn hạt nối nhau bằng liên kết. Liên kết kéo quá mức thì đứt, và không ai vẽ trước đường nứt.",
        "Trong tấm liền, vết nứt tỏa ra xa. Ở vách khối khô, mạch ngắt được vết nứt, nhưng cú va vẫn truyền sang khối bên.",
        "Mạch kim loại mềm giữ phần lớn đổ vỡ trong đúng một khối.",
        "Những cú bắn này chậm, cỡ đá băng văng lúc phóng, dụng cụ tuột tay, hay mảnh đã bị tấm chắn hãm lại.",
        "Mảnh vụn quỹ đạo lao khoảng mười cây số mỗi giây, thiên thạch khoảng hai mươi, đạn và vách đều chảy và bốc hơi, nên phải dùng tấm chắn nhiều lớp.",
      ],
      en: [
        "Now carry that lesson to the skin of a ship, and test it by calculation.",
        "We cut across three ceramic walls: one solid plate, a row of interlocking blocks laid dry, and blocks with soft metal seams.",
        "The joints curve like the pieces of a puzzle, so that no block can slip out.",
        "The computer treats the wall as many thousands of grains joined by bonds. A bond pulled too far breaks, and nobody draws the crack in advance.",
        "In the solid plate the cracks spread far. In the dry blocks a joint cuts a crack off, but the blow still travels into the next block.",
        "The soft metal seams keep most of the damage inside a single block.",
        "These are slow strikes, like stones and ice thrown up at launch, a tool let go, or a fragment already slowed by a shield.",
        "Debris in low orbit moves about ten kilometres a second and meteoroids about twenty; pellet and wall melt and boil, so it takes a shield of several layers.",
      ],
    },
    {
      id: "heal", cam: "heal", set: "wall", wall: 2, do: "heal", temp: 1100,
      title: L("Lửa làm gốm liền lại", "Fire that knits ceramic"),
      src: L("Sloof và cộng sự, Scientific Reports, 2016; Boatemaa và cộng sự, Journal of the American Ceramic Society, 2018", "Sloof and others, Scientific Reports, 2016; Boatemaa and others, Journal of the American Ceramic Society, 2018"),
      vi: [
        "Có một loại gốm chứa titan, nhôm và cacbon, gọi là pha MAX.",
        "Khi nứt và bị nung trong không khí, nhôm ở mặt nứt gặp ô xy và mọc thành oxit, lấp đầy khe.",
        "Gốm nhôm oxit trộn một phần năm pha này, sau một giờ ở một nghìn độ, gần như lấy lại đủ sức bền.",
        "Nhưng nó chỉ lấp được khe rất hẹp. Lỗ thủng và khe rộng vẫn còn đó.",
        "Trong không gian lạnh, không có gì xảy ra. Phải chờ lửa khí quyển lúc trở về, hoặc đặt lò sưởi trong vách.",
        "Kim loại nano còn có thể tự hàn nguội trong chân không, như Barr và cộng sự đã thấy năm hai nghìn không trăm hai mươi ba.",
      ],
      en: [
        "There is a family of ceramics made of titanium, aluminium and carbon, called MAX phases.",
        "When one cracks and is heated in air, the aluminium at the broken faces meets oxygen and grows into an oxide that fills the gap.",
        "Alumina with one part in five of this phase regains almost all its strength after an hour at a thousand degrees.",
        "But it fills only very narrow cracks. A hole or a wide gap stays where it is.",
        "In the cold of space nothing happens. It must wait for the fire of the return through the air, or carry heaters inside the wall.",
        "Some nanocrystalline metals can even weld themselves cold in a vacuum, as Barr and colleagues saw in twenty twenty-three.",
      ],
    },
    {
      id: "price", cam: "hole", set: "wall", wall: 1, do: "fire", d: 8, v: 150, liner: true,
      title: L("Cái giá của một ý tưởng hay", "The price of a good idea"),
      src: L("NASA, Puncture-healing polymers, LAR-TOPS-132", "NASA, Puncture-healing polymers, LAR-TOPS-132"),
      vi: [
        "Không ý tưởng nào miễn phí.",
        "Mạch khô để không khí lọt qua, dù rất chậm, ngay cả khi chưa viên đạn nào chạm tới.",
        "Vách khối còn lành chịu uốn kém hơn tấm liền, và cần đai ép chặt, tức là thêm khối lượng.",
        "Vì thế phía trong nên có thêm một lớp bịt kín.",
        "NASA đã thử những loại polyme tự khép lỗ ngay sau khi viên đạn xuyên qua.",
        "Vỏ tàu tốt có lẽ không phải một vật liệu thần kỳ, mà nhiều lớp, mỗi lớp lo một việc, như cách người xưa phối đá, gỗ, sắt và chì.",
      ],
      en: [
        "No idea comes free.",
        "Dry joints let air through, very slowly, even before anything has struck them.",
        "An unbroken block wall bends more weakly than a solid plate, and needs bands to squeeze it, which means more mass.",
        "So there should be a sealing layer on the inside.",
        "NASA has tested polymers that close a hole right after a projectile passes through them.",
        "A good hull is perhaps not one magic material but several layers, each with its own job, much as the old builders combined stone, wood, iron and lead.",
      ],
    },
  ];
  if (typeof module !== "undefined" && module.exports) module.exports = chapters;
  root.ShipScripts = root.ShipScripts || {};
  root.ShipScripts["ship-heal"] = chapters;
})(typeof window !== "undefined" ? window : globalThis);
