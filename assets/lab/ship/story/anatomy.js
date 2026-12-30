/* SKY-229 package C: the story of the station "Structure". Original text, written for the ear; vi[i] and en[i] say the
   same thing. view / path / fill / part / az tell the scene what to show (anatomy.js, onChapter). */
(function (root) {
  "use strict";
  const L = (vi, en) => ({ vi, en });
  const chapters = [
    {
      id: "shell", cam: "whole", view: "whole",
      title: L("Một cái bình biết bay", "A tank that flies"),
      src: L("T. H. G. Megson, Aircraft Structures for Engineering Students", "T. H. G. Megson, Aircraft Structures for Engineering Students"),
      vi: [
        "Trước mặt bạn là một con tàu bằng thép, cao năm mươi mét, đứng trong xưởng lắp ráp lúc chiều muộn.",
        "Nó được dựng theo các số liệu công khai về loại tàu này, không phải bản vẽ của một hãng nào.",
        "Nhìn mấy người đứng dưới chân tàu, bạn sẽ thấy nó lớn đến mức nào.",
        "Bên phải là thép trần, phản chiếu đèn xưởng; những gợn nhẹ trên mặt là vì tấm thép rất mỏng so với thân tàu.",
        "Bên trái là mảng gạch đen, mặt sẽ quay về phía gió khi tàu trở về.",
        "Điều đáng ngạc nhiên là con tàu gần như không có bộ khung riêng.",
        "Vỏ mỏng ấy vừa chứa nhiên liệu, vừa đỡ toàn bộ sức nặng.",
      ],
      en: [
        "In front of you stands a steel ship, fifty metres tall, in an assembly hall late in the day.",
        "It is built from public figures about ships of this kind, not from any maker's drawing.",
        "Look at the people at its foot and you will see how large it is.",
        "On the right is bare steel, mirroring the lamps of the hall; the gentle ripples are there because the sheet is very thin for such a body.",
        "On the left is the field of black tiles, the side that will face the wind on the way home.",
        "The surprising thing is that the ship has almost no frame of its own.",
        "That thin skin holds the fuel and also carries the whole weight.",
      ],
    },
    {
      id: "open", cam: "cut", view: "cut", fill: 0,
      title: L("Mở ra xem bên trong", "Open it up"),
      src: L("G. P. Sutton và O. Biblarz, Rocket Propulsion Elements", "G. P. Sutton and O. Biblarz, Rocket Propulsion Elements"),
      vi: [
        "Cắt bỏ một múi vỏ, ta thấy bên trong phần lớn là khoảng trống dành cho chất lỏng.",
        "Phía dưới là bình ôxy lỏng, phía trên nó là bình mêtan lỏng.",
        "Hai bình dùng chung một vách hình vòm, nên tiết kiệm được cả một đoạn thân.",
        "Một ống lớn chạy thẳng giữa bình ôxy, đưa mêtan xuống động cơ.",
        "Sát vách là các vòng khung và gân dọc, giữ cho lớp vỏ mỏng không bị móp.",
        "Trong mũi có hai bình cầu nhỏ, giữ riêng phần nhiên liệu dành cho lúc hạ cánh.",
        "Khoang hàng ở giữa mũi và bình chứa đang mang một chồng vệ tinh dẹt.",
      ],
      en: [
        "Cut away a slice of the skin and you find that the inside is mostly room for liquid.",
        "Below is the tank of liquid oxygen, above it the tank of liquid methane.",
        "The two share one domed wall, which saves a whole length of body.",
        "A large pipe runs down the middle of the oxygen tank and takes the methane to the engines.",
        "Against the wall are ring frames and stringers, which keep the thin skin from caving in.",
        "In the nose sit two small round tanks that hold back the fuel for the landing.",
        "The bay between the nose and the tanks is carrying a stack of flat satellites.",
      ],
    },
    {
      id: "fill", cam: "cut", view: "cut", fill: 1,
      title: L("Nạp đầy bình", "Fill the tanks"),
      src: L("NASA SP-8088, Liquid Rocket Metal Tanks and Tank Components, 1974", "NASA SP-8088, Liquid Rocket Metal Tanks and Tank Components, 1974"),
      vi: [
        "Bây giờ hai bình được nạp đầy, và chất lỏng nặng gấp nhiều lần chính con tàu rỗng.",
        "Ôxy lỏng lạnh đến mức hơi ẩm trong không khí đóng thành một lớp băng trắng ngoài vỏ.",
        "Các mũi tên chỉ áp suất đẩy vuông góc vào thành bình.",
        "Mũi tên càng xuống thấp càng dài, vì cột chất lỏng ở trên đè thêm xuống.",
        "Khi tàu tăng tốc, cột chất lỏng nặng lên, nên đáy bình phải chịu nhiều hơn lúc đứng yên.",
        "Áp suất ấy kéo căng thành bình theo vòng tròn, gấp đôi mức kéo theo chiều dọc.",
        "Cũng chính áp suất làm thân tàu cứng lại, như một lon nước còn nguyên nắp.",
      ],
      en: [
        "Now both tanks are filled, and the liquid weighs many times more than the empty ship.",
        "The liquid oxygen is so cold that the damp in the air freezes into a white coat on the skin.",
        "The arrows show the pressure pushing straight out against the wall.",
        "The lower the arrow, the longer it is, because the column of liquid above adds its weight.",
        "When the ship speeds up, the column grows heavier, so the floor carries more than it does at rest.",
        "That pressure stretches the wall round its circle, twice as hard as it pulls along its length.",
        "The same pressure also stiffens the body, like a drink can that has not been opened.",
      ],
    },
    {
      id: "path", cam: "path", view: "cut", path: true,
      title: L("Đường đi của lực đẩy", "The path of the thrust"),
      src: L("E. F. Bruhn, Analysis and Design of Flight Vehicle Structures, 1973", "E. F. Bruhn, Analysis and Design of Flight Vehicle Structures, 1973"),
      vi: [
        "Ánh sáng chạy lên trong hình cho thấy lực đẩy đi đâu sau khi rời động cơ.",
        "Ba động cơ ở giữa đẩy vào một đĩa dày, gọi là kết cấu nhận lực đẩy.",
        "Đĩa ấy trải lực ra khắp đáy vòm của bình ôxy.",
        "Vòm chuyển lực ra thành bình, rồi thành bình đưa lực lên tận mũi.",
        "Vậy là lớp thép mỏng đang bị nén dọc, và thứ nó sợ nhất là mất ổn định, tức là gập lại đột ngột.",
        "Gân dọc và áp suất trong bình là hai cách chống lại điều đó.",
        "Trạm Bền sẽ tính từng chỗ xem ứng suất lớn đến đâu.",
      ],
      en: [
        "The light running upward shows where the push goes after it leaves the engines.",
        "The three centre engines push on a thick disc called the thrust structure.",
        "The disc spreads the push all over the domed floor of the oxygen tank.",
        "The dome passes it out to the wall, and the wall carries it up to the nose.",
        "So the thin steel is being squeezed along its length, and what it fears most is buckling, a sudden folding.",
        "Stringers and the pressure inside are two ways of fighting that.",
        "The strength station works out how high the stress climbs at every spot.",
      ],
    },
    {
      id: "apart", cam: "apart", view: "apart",
      title: L("Mười tầng rời nhau", "Ten separate storeys"),
      src: L("NASA SP-8088, Liquid Rocket Metal Tanks and Tank Components, 1974", "NASA SP-8088, Liquid Rocket Metal Tanks and Tank Components, 1974"),
      vi: [
        "Tách con tàu ra, ta thấy nó là một chồng các đoạn được làm riêng.",
        "Mỗi đoạn thân là vài vòng thép cao chưa đến hai mét, hàn chồng lên nhau.",
        "Mỗi vòm được ghép từ nhiều múi cong, như múi của một quả cam.",
        "Mảng gạch đen bong ra khỏi bụng tàu; mỗi viên nhỏ hơn một gang tay mở rộng một chút.",
        "Bốn cánh lái nằm hai bên, quay quanh bản lề dài.",
        "Chạm vào một bộ phận bất kỳ để nghe nó chịu lực gì và được làm ra sao.",
      ],
      en: [
        "Pull the ship apart and you see that it is a stack of pieces made separately.",
        "Each length of body is a few steel rings, each under two metres tall, welded one on another.",
        "Each dome is joined from many curved pieces, like the segments of an orange.",
        "The black field of tiles lifts off the belly; each tile is about the size of an open hand.",
        "The four flaps lie to either side and turn on long hinges.",
        "Tap any part to hear what load it carries and how it is made.",
      ],
    },
  ];
  if (typeof module !== "undefined" && module.exports) module.exports = chapters;
  if (root) (root.ShipScripts = root.ShipScripts || {})["ship-anatomy"] = chapters;
})(typeof window !== "undefined" ? window : null);
