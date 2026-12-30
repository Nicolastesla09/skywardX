/* SKY-229, package E: the story of "Making it". Same shape and voice as ../../narration-scripts.js. Original text.
   chapter = { id, cam (which process), p (where its time bar starts), view?, set?, choose?, title, src, vi, en } */
(function (root) {
  "use strict";
  const L = (vi, en) => ({ vi, en });
  const S = [
    {
      id: "powder", cam: "print", p: 0.5, view: "part",
      title: L("Mọc lên từ bột", "Grown out of powder"),
      src: L("Gradl và cộng sự, Metal Additive Manufacturing for Propulsion Applications, 2022", "Gradl and others, Metal Additive Manufacturing for Propulsion Applications, 2022"),
      vi: [
        "Đây là buồng đốt của một động cơ tên lửa, đang mọc lên giữa một hộp đầy bột đồng.",
        "Mỗi lượt, một lưỡi gạt trải một lớp bột mỏng hơn sợi tóc.",
        "Rồi tia laser chạy qua đúng những chỗ cần thành kim loại, và nơi nó đi qua, bột chảy ra rồi đông lại.",
        "Tấm đế hạ xuống một chút, lớp mới phủ lên, và cứ thế hàng nghìn lần.",
        "Góc bột ở phía trước được cắt bỏ để ta thấy bên trong: trong thành buồng đốt là hàng chục rãnh nhỏ.",
        "Khi động cơ chạy, nhiên liệu lạnh sẽ chảy qua các rãnh ấy và giữ cho đồng khỏi nóng chảy.",
        "Trước đây người ta phải phay từng rãnh rồi bọc kín bằng một lớp vỏ. Nay chúng được in liền một khối.",
      ],
      en: [
        "This is the combustion chamber of a rocket engine, growing inside a box full of copper powder.",
        "Each turn, a blade spreads a layer of powder thinner than a hair.",
        "Then a laser runs over just the places that are to become metal, and where it passes, the powder melts and sets.",
        "The build plate sinks a little, a new layer is spread, and so on for thousands of times.",
        "The near corner of powder is cut away so that we can look in: inside the chamber wall run dozens of small channels.",
        "When the engine fires, cold fuel flows through those channels and keeps the copper from melting.",
        "Builders used to mill the channels one by one and then close them with a jacket. Now they are printed in one piece.",
      ],
    },
    {
      id: "pool", cam: "print", p: 0.3, view: "pool",
      title: L("Một giọt kim loại biết nói", "What one drop of metal tells"),
      src: L("Rosenthal, bài toán nguồn nhiệt chuyển động, 1946", "Rosenthal, the moving source of heat, 1946"),
      vi: [
        "Nhìn gần hàng trăm lần, chỗ tia laser chạm vào là một vũng kim loại lỏng bé xíu kéo theo cái đuôi nóng.",
        "Hình dạng của nó tính được bằng một công thức mà một kỹ sư hàn đã viết ra từ thập niên bốn mươi.",
        "Quét quá nhanh hoặc công suất quá yếu, vũng chảy hẹp lại, và giữa các vệt còn sót những khe không ngấu.",
        "Dồn năng lượng quá mạnh thì kim loại sôi, khoét thành một lỗ sâu, rồi nhốt khí lại trong đó.",
        "Giữa hai lỗi ấy là một cửa sổ hẹp, và đó là nơi người thợ in phải đứng.",
        "Đồng khó in hơn thép, vì nó dẫn nhiệt quá giỏi: nhiệt chạy đi trước khi kịp làm chảy.",
      ],
      en: [
        "Seen a few hundred times closer, the spot under the laser is a tiny pool of liquid metal trailing a hot tail.",
        "Its shape follows from a formula that a welding engineer wrote down in the nineteen forties.",
        "Scan too fast or with too little power, and the pool narrows, leaving unfused gaps between the tracks.",
        "Pour in too much, and the metal boils, drills a deep hole, and then traps gas inside it.",
        "Between those two faults lies a narrow window, and that is where the printer has to stand.",
        "Copper is harder to print than steel, because it carries heat so well: the warmth runs off before it can melt.",
      ],
    },
    {
      id: "ring", cam: "ring", p: 0.02,
      title: L("Cuộn thép thành vòng", "A coil becomes a ring"),
      src: L("Kalpakjian và Schmid, Manufacturing Engineering and Technology", "Kalpakjian and Schmid, Manufacturing Engineering and Technology"),
      vi: [
        "Thân bồn bắt đầu là một cuộn thép không gỉ, dải thép cao gần hai mét và dày bằng vài tờ bìa.",
        "Các con lăn kéo dải thép ra và uốn nó thành vòng tròn đường kính chín mét.",
        "Điều lạ là muốn có vòng rộng chín mét, con lăn phải ép thép quanh một đường cong chỉ rộng chưa tới một mét.",
        "Lý do là thép đàn hồi: vừa rời con lăn, nó bung ngược ra, gần như muốn thẳng lại.",
        "Khi hai đầu gặp nhau, một đầu hàn laser chạy dọc theo đường nối.",
        "Vệt hàn sáng trắng, nguội dần sang cam, rồi để lại những dải màu rơm, tím và xanh do lớp oxit mỏng.",
      ],
      en: [
        "The wall of a tank begins as a coil of stainless steel, a strip nearly two metres tall and a few cards thick.",
        "Rollers pull the strip off the coil and bend it into a circle nine metres across.",
        "The strange part is that to get a ring that wide, the rollers must force the steel round a curve less than a metre in radius.",
        "The reason is spring: the moment it leaves the rollers, the steel springs back, almost as if it wanted to lie flat again.",
        "When the two ends meet, a laser welding head runs down the seam.",
        "The bead shines white, cools to orange, and leaves bands of straw, purple and blue from a very thin skin of oxide.",
      ],
    },
    {
      id: "iso", cam: "mill", p: 0.3,
      title: L("Gọt đi để được cứng", "Cut away to make it stiff"),
      src: L("NASA, Isogrid Design Handbook, 1973", "NASA, Isogrid Design Handbook, 1973"),
      vi: [
        "Ở đây một con dao phay đang khoét một tấm hợp kim nhôm dày thành một mạng lưới tam giác.",
        "Phần còn lại là một lớp vỏ mỏng cùng những đường gân liền khối với nó.",
        "Gân chạy theo ba hướng, nên tấm chịu nén và chịu uốn gần như nhau theo mọi phía.",
        "Dao quay hàng chục nghìn vòng mỗi phút, phoi bay ra cong như vỏ bào, còn dung dịch tưới làm nguội.",
        "Cứ sáu phần kim loại mua về thì khoảng năm phần thành phoi.",
        "Phí phạm, nhưng không có một mối nối nào giữa gân và vỏ để mà nứt.",
      ],
      en: [
        "Here a milling cutter is hollowing a thick plate of aluminium alloy into a lattice of triangles.",
        "What remains is a thin skin with ribs that are one piece with it.",
        "The ribs run in three directions, so the panel resists squeezing and bending almost equally every way.",
        "The cutter turns tens of thousands of times a minute, chips fly off curled like shavings, and coolant washes them away.",
        "Of every six parts of metal that are bought, about five end up as chips.",
        "It is wasteful, but there is not a single joint between rib and skin that could crack.",
      ],
    },
    {
      id: "stir", cam: "fsw", p: 0.25,
      title: L("Hàn mà không nấu chảy", "Welding without melting"),
      src: L("Mishra và Ma, Friction stir welding and processing, 2005", "Mishra and Ma, Friction stir welding and processing, 2005"),
      vi: [
        "Hợp kim nhôm lithium rất nhẹ, nhưng nấu chảy nó để hàn thì dễ sinh rỗ khí và nứt.",
        "Năm một chín chín mốt, ở Viện Hàn của Anh, người ta tìm ra một cách khác.",
        "Một trụ thép có mũi nhọn quay tít, ấn vào khe giữa hai tấm, làm kim loại nóng mềm như đất sét mà không chảy.",
        "Trụ đi tới đâu, kim loại bị khuấy từ bên này sang bên kia rồi dính liền lại ở đó.",
        "Trên mặt mối hàn còn lại những vết nửa vầng trăng, mỗi vết là một vòng quay của dụng cụ.",
        "Không có tia lửa, không có hồ quang, chỉ có tiếng rít và hơi nóng.",
      ],
      en: [
        "Aluminium lithium alloy is very light, but melting it to weld it tends to leave pores and cracks.",
        "In nineteen ninety one, at The Welding Institute in Britain, another way was found.",
        "A spinning steel shoulder with a pin is pushed into the joint, and the metal turns soft as clay without ever melting.",
        "As the tool travels, metal is stirred from one side to the other and knits together behind it.",
        "On top of the weld it leaves half moon marks, one for every turn of the tool.",
        "There are no sparks and no arc, only a whine and a wave of warmth.",
      ],
    },
    {
      id: "cold", cam: "test", p: 0.45,
      title: L("Kéo lạnh cho cứng thêm", "Stretched cold to grow stronger"),
      src: L("Tiêu chuẩn châu Âu EN 13458, phụ lục về kéo lạnh thép austenit", "European standard EN 13458, annex on pressure strengthening of austenitic steel"),
      vi: [
        "Trước khi bay, bồn được thử. Người ta bơm đầy nitơ lỏng, lạnh gần hai trăm độ âm, rồi tăng áp suất.",
        "Sương giá bò dần lên vỏ, cho thấy mực chất lỏng bên trong.",
        "Thép không gỉ loại này có một tính lạ: càng bị kéo giãn trong lạnh, nó càng cứng.",
        "Một phần cấu trúc tinh thể của nó đổi sang dạng khác, gọi là mactenxit, cứng hơn nhiều.",
        "Vì vậy người ta cố ý thổi căng bồn quá điểm chảy một chút, và nó phình ra, rồi giữ luôn kích thước mới.",
        "Sau lần thử, thành bồn chịu được ứng suất cao hơn mà không cần dày thêm.",
      ],
      en: [
        "Before it flies, a tank is tried. It is filled with liquid nitrogen, nearly two hundred degrees below freezing, and then pressed.",
        "Frost creeps up the wall and shows how high the liquid stands.",
        "This kind of stainless steel has an odd habit: the more it is stretched in the cold, the stronger it gets.",
        "Part of its crystal structure changes into another form, called martensite, which is much harder.",
        "So the tank is deliberately blown a little past its yield point, swells, and keeps its new size.",
        "After that trial the wall can carry a higher stress without being any thicker.",
      ],
    },
    {
      id: "way", cam: "print", choose: true, part: "ring", n: 1, way: "lpbf",
      title: L("Chọn cách làm", "Choosing the way"),
      src: L("Ashby, Materials Selection in Mechanical Design", "Ashby, Materials Selection in Mechanical Design"),
      vi: [
        "Sao không in luôn cả vòng thân bồn chín mét cho gọn?",
        "Chưa có máy in bột nào đủ lớn. Mà kể cả có, một vòng cũng mất nhiều tháng.",
        "Cuộn tấm rồi hàn chỉ mất vài ngày, và gần như không bỏ phí gì.",
        "Còn buồng đốt nhỏ mà đầy rãnh ngoằn ngoèo thì ngược lại: in là cách hợp nhất.",
        "Không có cách làm nào tốt nhất cho mọi thứ.",
        "Kỹ sư chọn theo hình dạng, số lượng, độ bền cần có và thời gian chờ được.",
      ],
      en: [
        "Why not simply print the whole nine metre ring of the tank?",
        "No powder machine is big enough. And even if one were, a single ring would take many months.",
        "Rolling a strip and welding it takes a few days, and wastes almost nothing.",
        "A small chamber full of winding channels is the other way round: there printing is the best fit.",
        "No way of making is best for everything.",
        "An engineer chooses by shape, by number, by the strength required and by how long one can wait.",
      ],
    },
  ];
  if (typeof module === "object" && module.exports) module.exports = S;
  else { root.ShipScripts = root.ShipScripts || {}; root.ShipScripts["ship-make"] = S; }
})(typeof window !== "undefined" ? window : globalThis);
