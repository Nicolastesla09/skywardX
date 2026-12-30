/* SKY-229: the story of the airflow station. Original text, written for the ear; vi[i] and en[i] say the same thing.
   chapter = { id, cam, phase, pos, view, aoa?, lost?, play?, title, src, vi, en } ; the fields set the scene. */
(function (root) {
  "use strict";
  const L = (vi, en) => ({ vi, en });
  const SCRIPT = [
    {
      id: "sound", cam: "climb", phase: "climb", pos: 0.22, view: "photo",
      title: L("Bức tường âm thanh", "The sound barrier"),
      src: L("John Anderson, Modern Compressible Flow", "John Anderson, Modern Compressible Flow"),
      vi: [
        "Con tàu đang leo lên, và sắp chạm tới tốc độ của âm thanh.",
        "Không khí báo tin cho nhau bằng âm thanh: phía trước có vật đang tới, hãy dạt ra.",
        "Ở quanh mũi và cánh, khí phải lách qua nên chạy nhanh hơn, có chỗ đã nhanh hơn cả âm thanh.",
        "Chỗ khí giãn ra thì lạnh đi đột ngột, và hơi ẩm trong đó ngưng thành mây.",
        "Đám mây trắng ôm lấy thân tàu không phải là khói, mà là nước vừa hiện hình.",
        "Hình vẽ ở đây tính cho riêng con tàu tầng trên; ngoài đời nó còn ngồi trên tên lửa đẩy.",
      ],
      en: [
        "The ship is climbing, and it is about to reach the speed of sound.",
        "Air passes news along at the speed of sound: something is coming, move aside.",
        "Around the nose and the flaps the air has to slip past, so it runs faster, in places faster than sound.",
        "Where the air spreads out it cools all at once, and its moisture turns into cloud.",
        "The white cloud hugging the ship is not smoke, it is water that has just become visible.",
        "The picture here is worked out for the upper ship alone; in real flight it still rides on its booster.",
      ],
    },
    {
      id: "schlieren", cam: "climb", phase: "climb", pos: 0.97, view: "schlieren",
      title: L("Nhìn thấy không khí", "Seeing the air"),
      src: L("Gary Settles, Schlieren and Shadowgraph Techniques", "Gary Settles, Schlieren and Shadowgraph Techniques"),
      vi: [
        "Không khí trong suốt, nhưng chỗ đặc và chỗ loãng bẻ cong tia sáng khác nhau.",
        "Cách chụp gọi là schlieren dùng một lưỡi dao chắn một phần ánh sáng, để chỗ bị bẻ cong hiện thành sáng và tối.",
        "Bây giờ con tàu bay nhanh gấp ba lần âm thanh.",
        "Không khí không kịp nhận tin, nên bị dồn lại trên những mặt rất mỏng, gọi là sóng xung kích.",
        "Một sóng đứng trước mũi, những sóng khác mọc ra từ gốc các cánh.",
        "Phía sau đuôi là vùng loãng, nơi khí chưa kịp lấp lại chỗ con tàu vừa đi qua.",
      ],
      en: [
        "Air is clear, but its dense parts and its thin parts bend light differently.",
        "The method called schlieren blocks part of the light with a knife edge, so that bent rays show as bright and dark.",
        "Now the ship is flying three times faster than sound.",
        "The air gets no warning, so it piles up on very thin sheets, called shock waves.",
        "One shock stands ahead of the nose, others grow from the roots of the flaps.",
        "Behind the tail lies a thin region, where the air has not yet filled the space the ship just left.",
      ],
    },
    {
      id: "blunt", cam: "belly", phase: "entry", pos: 0.34, view: "photo",
      title: L("Về nhà bằng bụng", "Coming home belly first"),
      src: L("Allen và Eggers, nghiên cứu về vật thể đầu tù, NACA, 1958", "Allen and Eggers, the blunt body studies, NACA, 1958"),
      vi: [
        "Lúc trở về, con tàu không chúi mũi xuống, mà nằm ngửa gần như ngang và đưa cả cái bụng ra trước gió.",
        "Một vật tù đẩy sóng xung kích ra xa khỏi mình.",
        "Phần lớn năng lượng đi vào không khí nóng rồi trôi ra phía sau, chỉ một phần nhỏ ngấm vào vỏ tàu.",
        "Lớp sáng quanh bụng chính là khí bị nén, nằm giữa sóng xung kích và lớp gạch.",
        "Bề dày của lớp ấy được giải bằng máy tính từ các phương trình chuyển động của chất khí.",
        "Cách giải này đã được thử trên quả cầu và hình trụ, rồi so với các công thức đo từ ống gió.",
      ],
      en: [
        "On the way home the ship does not dive nose first, it leans far back and puts its whole belly to the wind.",
        "A blunt body pushes the shock wave away from itself.",
        "Most of the energy goes into hot air that streams away behind, and only a small part soaks into the ship.",
        "The bright layer round the belly is squeezed gas, held between the shock wave and the tiles.",
        "The thickness of that layer was solved by computer from the equations of gas motion.",
        "The same method was tried on a ball and a cylinder, and compared with formulas fitted to wind tunnel tests.",
      ],
    },
    {
      id: "glow", cam: "wake", phase: "entry", pos: 0.24, view: "photo", play: false,
      title: L("Không khí bị xé ra", "Air torn apart"),
      src: L("John Anderson, Hypersonic and High Temperature Gas Dynamics", "John Anderson, Hypersonic and High Temperature Gas Dynamics"),
      vi: [
        "Sau sóng xung kích, không khí nóng hàng nghìn độ.",
        "Ở sức nóng ấy, các phân tử ô xy bị xé làm đôi, rồi đến lượt ni tơ.",
        "Việc xé phân tử ngốn rất nhiều năng lượng, nên khí bớt nóng và đặc hơn, lớp khí ép sát vào bụng hơn.",
        "Khí đã bị đốt nóng thì phát sáng, ngả hồng và cam.",
        "Vệt sáng kéo dài phía sau là khí còn nóng đang rời con tàu.",
        "Màu sắc trên hình được vẽ theo mắt nhìn, còn chỗ nào nóng và đặc thì lấy từ lời giải.",
      ],
      en: [
        "Behind the shock wave the air is thousands of degrees hot.",
        "In that heat the molecules of oxygen are torn in two, and then those of nitrogen.",
        "Tearing molecules apart eats a great deal of energy, so the gas is less hot and more dense, and the layer presses closer to the belly.",
        "Gas heated like this gives off light, pink and orange.",
        "The long bright trail is gas, still hot, leaving the ship behind.",
        "The colours are painted as the eye would see them, while the places that are hot and dense come from the solution.",
      ],
    },
    {
      id: "wall", cam: "belly", phase: "entry", pos: 0.3, view: "temp",
      title: L("Cái gì hỏng trước", "What gives way first"),
      src: L("Sutton và Graves, công thức dòng nhiệt ở điểm dừng, NASA, 1971", "Sutton and Graves, stagnation point heating, NASA, 1971"),
      vi: [
        "Nhiệt dồn mạnh nhất vào chỗ nhọn: chóp mũi và mép các cánh.",
        "Bụng tàu được che bằng gạch gốm, dẫn nhiệt rất kém.",
        "Gạch đỏ rực ở mặt ngoài, trong khi lớp thép ngay bên dưới vẫn chịu được.",
        "Khớp cánh là chỗ khó nhất, vì khí nóng len vào khe mà gạch không che kín được.",
        "Thử đổi vỏ sang nhôm hay sợi carbon: nhẹ hơn, nhưng chúng chịu nóng kém hơn thép nhiều.",
        "Bảng bên cạnh cho biết chỗ nào vượt ngưỡng trước, và vào lúc nào trên đường về.",
      ],
      en: [
        "Heat falls hardest on the sharp places: the tip of the nose and the edges of the flaps.",
        "The belly is covered with ceramic tiles, which pass heat very poorly.",
        "The tiles glow on the outside, while the steel just beneath them can still bear it.",
        "The flap hinge is the hardest place, because hot gas creeps into a gap that tiles cannot fully cover.",
        "Try a skin of aluminium or carbon fibre instead: lighter, but far less able to stand heat than steel.",
        "The panel tells which place passes its limit first, and when on the way home.",
      ],
    },
    {
      id: "lost", cam: "lost", phase: "entry", pos: 0.34, view: "photo", lost: true,
      title: L("Một viên gạch rơi mất", "One tile gone"),
      src: L("Chuyến bay STS-27 của tàu con thoi Atlantis, NASA, 1988", "Space Shuttle Atlantis, flight STS-27, NASA, 1988"),
      vi: [
        "Năm một nghìn chín trăm tám mươi tám, tàu con thoi Atlantis trở về mà thiếu mất một viên gạch ở bụng.",
        "Chỗ ấy tình cờ nằm trên một tấm kim loại dày, nên con tàu thoát nạn.",
        "Ở đây, ô trống để trần lớp vỏ mỏng trước dòng khí nóng.",
        "Mép ô còn làm khí xoáy vào, nên chỗ đó nhận nhiệt nhiều hơn xung quanh.",
        "Vỏ thép đỏ lên, mềm đi, và với vỏ nhôm thì thủng hẳn.",
        "Hàng nghìn viên gạch nhỏ, viên nào cũng phải ở đúng chỗ của nó.",
      ],
      en: [
        "In nineteen eighty eight the shuttle Atlantis came home with one tile missing from its belly.",
        "By luck that spot sat over a thick metal plate, and the ship survived.",
        "Here the empty socket leaves the thin skin bare to the hot flow.",
        "The edges of the socket also stir the gas, so this spot takes more heat than its surroundings.",
        "A steel skin turns red and weak, and an aluminium skin burns right through.",
        "Thousands of small tiles, and every one of them has to stay in its place.",
      ],
    },
    {
      id: "limits", cam: "side", phase: "entry", pos: 0.5, view: "flow",
      title: L("Điều lời giải chưa biết", "What the solution does not know"),
      src: L("Eleuterio Toro, Riemann Solvers and Numerical Methods for Fluid Dynamics", "Eleuterio Toro, Riemann Solvers and Numerical Methods for Fluid Dynamics"),
      vi: [
        "Các đường sáng này đi theo vận tốc khí mà máy đã giải ra.",
        "Lời giải coi không khí không có ma sát, nên không thấy lớp mỏng dính sát vỏ.",
        "Nó cũng không biết dòng khí tách khỏi mặt sau và cuộn xoáy thế nào.",
        "Nó coi phản ứng hóa học xảy ra tức thì, điều không hẳn đúng ở tít trên cao.",
        "Vì thế áp suất phía đón gió đáng tin hơn nhiều so với những gì ở phía khuất gió.",
        "Người thiết kế thật còn phải thử trong ống gió, và bay thử.",
      ],
      en: [
        "These bright threads follow the velocity of the air that the machine solved for.",
        "The solution treats air as having no friction, so it misses the thin layer clinging to the skin.",
        "Nor does it know how the flow breaks away from the back and rolls up into eddies.",
        "It takes chemical reactions to happen at once, which is not quite true very high up.",
        "That is why the pressure on the windward side can be trusted far more than anything in the lee.",
        "Real designers still have to test in wind tunnels, and then fly.",
      ],
    },
  ];
  root.ShipScripts = root.ShipScripts || {};
  root.ShipScripts["ship-cfd"] = SCRIPT;
  if (typeof module === "object" && module.exports) module.exports = SCRIPT;
})(typeof window !== "undefined" ? window : globalThis);
