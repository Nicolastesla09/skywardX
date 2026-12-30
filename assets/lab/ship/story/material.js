/* SKY-229 package C: the story of the station "Materials". Original text, written for the ear; vi[i] and en[i] say the
   same thing. mat / mode / temp / chart tell the scene what to show (material.js, onChapter). */
(function (root) {
  "use strict";
  const L = (vi, en) => ({ vi, en });
  const chapters = [
    {
      id: "choose", cam: "table", mat: "steel", mode: "look",
      title: L("Chọn vật liệu là chọn cái phải trả", "Every choice has its price"),
      src: L("M. F. Ashby, Materials Selection in Mechanical Design", "M. F. Ashby, Materials Selection in Mechanical Design"),
      vi: [
        "Trước mắt là một cuộn thép mỏng, loại thép không gỉ được cán nguội cho cứng.",
        "Phía sau là chín mẫu khác, từ nhôm pha liti đến gốm chịu lửa.",
        "Không mẫu nào giỏi mọi việc, và con tàu phải chịu cả giá lạnh lẫn lửa đỏ.",
        "Thép nặng gần gấp ba nhôm, vậy mà nó vẫn được chọn cho loại tàu này.",
        "Lý do nằm ở hai đầu của nhiệt kế.",
        "Chạm vào một mẫu để đưa nó lên trước.",
      ],
      en: [
        "In front of you is a coil of thin steel, a stainless steel rolled cold to harden it.",
        "Behind it stand nine other samples, from aluminium with lithium to ceramic that stands fire.",
        "No sample is good at everything, and the ship must live through deep cold and red heat.",
        "Steel is nearly three times as heavy as aluminium, and yet ships of this kind are made of it.",
        "The reason lies at the two ends of the thermometer.",
        "Tap a sample to bring it forward.",
      ],
    },
    {
      id: "cold", cam: "machine", mat: "steel", mode: "pull", temp: "cold",
      title: L("Kéo một thanh thép thật lạnh", "Pull a bar of very cold steel"),
      src: L("R. P. Reed và A. F. Clark, Materials at Low Temperatures, 1983", "R. P. Reed and A. F. Clark, Materials at Low Temperatures, 1983"),
      vi: [
        "Máy kéo giữ hai đầu một thanh mẫu và từ từ kéo ra.",
        "Thanh này đã được làm lạnh như ôxy lỏng, nên trên mặt nó có một lớp sương trắng.",
        "Trên màn hình, đường cong đi lên thẳng: kim loại đang đàn hồi, thả ra là về như cũ.",
        "Rồi đường cong uốn xuống: từ đây thanh mẫu giãn ra và không về lại nữa.",
        "Thép loại này càng lạnh càng bền, mà vẫn dẻo.",
        "Đến cuối, nó thắt lại ở giữa rồi mới đứt, như một lời báo trước.",
      ],
      en: [
        "The testing machine grips both ends of a sample bar and slowly draws them apart.",
        "This bar has been chilled as cold as liquid oxygen, so frost lies on it.",
        "On the screen the curve climbs straight: the metal is springy and would go back if let go.",
        "Then the curve bends over: from here on the bar stretches and does not come back.",
        "This kind of steel grows stronger in the cold and stays ductile.",
        "At the end it necks in the middle before it breaks, a warning of its own.",
      ],
    },
    {
      id: "hot", cam: "machine", mat: "alli", mode: "pull", temp: "red",
      title: L("Cùng phép thử, khi nóng đỏ", "The same test, red hot"),
      src: L("ASM Handbook, tập 2, Hợp kim nhôm và hợp kim màu", "ASM Handbook, volume two, Nonferrous Alloys"),
      vi: [
        "Bây giờ thử thanh nhôm pha liti ở nhiệt độ làm thép đỏ lên.",
        "Nhôm không chờ được đến đó: nó đã chảy ở khoảng sáu trăm độ.",
        "Máy chẳng cần kéo, thanh mẫu tự rũ xuống.",
        "Ngay ở hai trăm độ, nhôm này đã mất khoảng một phần ba sức bền.",
        "Vỏ nhôm muốn trở về từ quỹ đạo phải mặc áo chắn nhiệt ở khắp nơi.",
        "Đổi lại, nó nhẹ và cứng, nên nhiều tên lửa dùng nó cho bình nhiên liệu lạnh.",
      ],
      en: [
        "Now try a bar of aluminium with lithium at a heat that makes steel glow.",
        "The aluminium cannot wait that long: it has already melted at about six hundred degrees.",
        "The machine has nothing to pull; the bar slumps by itself.",
        "Even at two hundred degrees this aluminium has lost about a third of its strength.",
        "An aluminium hull that means to come back from orbit must be wrapped in a heat shield all over.",
        "In return it is light and stiff, so many rockets use it for their cold tanks.",
      ],
    },
    {
      id: "torch", cam: "torch", mat: "carbon", mode: "torch",
      title: L("Đưa lửa vào", "Bring the flame"),
      src: L("F. C. Campbell, Structural Composite Materials, 2010", "F. C. Campbell, Structural Composite Materials, 2010"),
      vi: [
        "Một ngọn đèn khò được đưa vào tấm sợi cacbon.",
        "Sợi cacbon nhẹ nhất trong số các vật liệu làm vỏ.",
        "Nhưng các sợi được dán với nhau bằng nhựa, và nhựa thì không chịu được lửa.",
        "Đường nhiệt độ trên màn hình leo lên nhanh, rồi vượt qua vạch đỏ.",
        "Mặt tấm đen đi, các lớp bắt đầu tách rời.",
        "Nhẹ, nhưng không sống được trong lửa: đó là cái giá của cacbon.",
      ],
      en: [
        "A torch is brought up to a plate of carbon fibre.",
        "Carbon fibre is the lightest of the materials for a hull.",
        "But the fibres are glued together with resin, and resin cannot stand fire.",
        "The temperature line on the screen climbs fast and crosses the red mark.",
        "The face of the plate blackens and its layers begin to part.",
        "Light, but not able to live in fire: that is the price of carbon.",
      ],
    },
    {
      id: "dip", cam: "dewar", mat: "steel", mode: "dip",
      title: L("Thả vào nitơ lỏng", "Into liquid nitrogen"),
      src: L("J. G. Weisend, Handbook of Cryogenic Engineering, 1998", "J. G. Weisend, Handbook of Cryogenic Engineering, 1998"),
      vi: [
        "Tấm thép đang ở nhiệt độ phòng được hạ vào nitơ lỏng.",
        "Lúc đầu nó nguội khá chậm, dù chất lỏng lạnh đến âm một trăm chín mươi sáu độ.",
        "Đó là vì lỏng sôi thành một lớp hơi mỏng, ngăn không cho chạm vào kim loại.",
        "Khi tấm đã đủ lạnh, lớp hơi vỡ, lỏng chạm thẳng vào thép và sôi dữ dội.",
        "Đường nhiệt độ đổ xuống gần như thẳng đứng.",
        "Người ta thử bình của tàu bằng nitơ lỏng, vì nó lạnh như nhiên liệu mà không cháy.",
      ],
      en: [
        "A steel plate at room temperature is lowered into liquid nitrogen.",
        "At first it cools rather slowly, though the liquid is at minus one hundred and ninety six degrees.",
        "That is because the liquid boils into a thin layer of gas that keeps it off the metal.",
        "When the plate is cold enough the layer breaks, the liquid touches the steel and boils hard.",
        "The temperature line drops almost straight down.",
        "Tanks of ships are tested with liquid nitrogen, because it is as cold as the fuel and does not burn.",
      ],
    },
    {
      id: "all", cam: "table", mat: "titanium", mode: "look", chart: true,
      title: L("Mọi đường bền trên một tờ", "All the strengths on one sheet"),
      src: L("MMPDS, Metallic Materials Properties Development and Standardization", "MMPDS, Metallic Materials Properties Development and Standardization"),
      vi: [
        "Đồ thị này vẽ sức bền của từng vật liệu theo nhiệt độ.",
        "Titan rất cao ở bên lạnh, nhưng nó có thể bốc cháy trong ôxy lỏng.",
        "Kim loại nào cũng tụt xuống khi sang bên nóng, chỉ khác nhau tụt sớm hay muộn.",
        "Gốm thì gần như đi ngang, nhưng nó giòn và không hàn được thành bình.",
        "Đường của Akasha là hư cấu, chỉ để nhắc ta điều chưa ai làm được.",
        "Vỏ bạn chọn ở đây sẽ theo bạn sang các trạm khác.",
      ],
      en: [
        "This chart draws the strength of each material against temperature.",
        "Titanium stands very high on the cold side, but it can catch fire in liquid oxygen.",
        "Every metal sags towards the hot side; they differ only in how soon.",
        "Ceramic runs almost level, but it is brittle and cannot be welded into a tank.",
        "The line of Akasha is fiction, there only to remind us of what nobody can yet make.",
        "The hull you choose here goes with you to the other stations.",
      ],
    },
  ];
  if (typeof module !== "undefined" && module.exports) module.exports = chapters;
  if (root) (root.ShipScripts = root.ShipScripts || {})["ship-material"] = chapters;
})(typeof window !== "undefined" ? window : null);
