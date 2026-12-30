/* SKY-229: the story of the strength station. Same shape and voice as assets/lab/narration-scripts.js.
   `fea` tells the scene what to show: { moment, g, p (bar), show, cut, study, def, brk (ms before the break test) }. */
(function (root) {
  "use strict";
  const L = (vi, en) => ({ vi, en });
  const list = [
    {
      id: "pieces", cam: "full", fea: { moment: "lift", p: 6 },
      title: L("Chia con tàu thành mảnh nhỏ", "A ship cut into small pieces"),
      src: L("Turner, Clough, Martin và Topp, Journal of the Aeronautical Sciences, 1956", "Turner, Clough, Martin and Topp, Journal of the Aeronautical Sciences, 1956"),
      vi: [
        "Không ai viết được một công thức cho cả con tàu, với váy đuôi, ba vòm, hàng chục vành và một cửa khoang hàng.",
        "Các kỹ sư hàng không những năm một nghìn chín trăm năm mươi nghĩ ra cách khác: chia vỏ thành thật nhiều mảnh nhỏ.",
        "Mỗi mảnh đủ đơn giản để tính, và các mảnh giữ lấy nhau ở những điểm chung.",
        "Máy tính giải hàng trăm nghìn phương trình cùng lúc, rồi cho biết mỗi điểm dịch đi bao nhiêu.",
        "Từ độ dịch ấy suy ra ứng suất, tức là vật liệu ở đó đang bị kéo hay bị ép mạnh đến đâu.",
        "Màu trên con tàu này không vẽ bằng tay: mỗi chấm là một con số do bộ giải tìm ra.",
      ],
      en: [
        "Nobody can write one formula for a whole ship, with its skirt, three domes, dozens of rings and a cargo door.",
        "Aircraft engineers of the nineteen fifties found another way: cut the shell into a great many small pieces.",
        "Each piece is simple enough to work out, and the pieces hold on to each other at shared points.",
        "A computer solves hundreds of thousands of equations at once, and tells how far every point has moved.",
        "From that movement follows the stress: how hard the material there is being pulled or squeezed.",
        "The colours on this ship were not painted by hand: every spot is a number the solver found.",
      ],
    },
    {
      id: "hoop", cam: "tanks", fea: { moment: "fill", p: 6, show: "h" },
      title: L("Quả bóng bằng thép", "A balloon made of steel"),
      src: L("Timoshenko và Woinowsky-Krieger, Theory of Plates and Shells, 1959", "Timoshenko and Woinowsky-Krieger, Theory of Plates and Shells, 1959"),
      vi: [
        "Hai bình nhiên liệu được bơm căng, và khí bên trong đẩy vách ra mọi phía.",
        "Trên thân trụ, lực kéo theo vòng tròn lớn gấp đúng hai lần lực kéo dọc theo thân.",
        "Vì thế một quả bóng dài bơm quá căng bao giờ cũng rách theo chiều dọc.",
        "Công thức tay cho thân trụ rất đơn giản, và bộ giải phải cho ra đúng con số ấy thì mới đáng tin.",
        "Ở đây hai bên khớp nhau đến khoảng một phần nghìn.",
        "Áp suất làm vách căng ra, nên con tàu đứng cứng cáp hơn, giống một lon nước chưa mở.",
      ],
      en: [
        "The two propellant tanks are pumped up, and the gas inside pushes the wall outward everywhere.",
        "In the round barrel, the pull around the circle is exactly twice the pull along the length.",
        "That is why a long balloon blown too hard always splits lengthwise.",
        "The hand formula for a barrel is very simple, and the solver has to reproduce it before it can be trusted.",
        "Here the two agree to about one part in a thousand.",
        "Pressure stretches the wall tight, so the ship stands stiffer, like a can of drink that is still closed.",
      ],
    },
    {
      id: "joint", cam: "joint", fea: { moment: "fill", p: 6 },
      title: L("Chỗ khó nhất là chỗ nối", "The hard part is the joint"),
      src: L("Bushnell, Computerized Buckling Analysis of Shells, 1985", "Bushnell, Computerized Buckling Analysis of Shells, 1985"),
      vi: [
        "Giữa một tấm trơn, ứng suất hiền lành và dễ đoán. Rắc rối nằm ở nơi các tấm gặp nhau.",
        "Ở chân bình ô-xy, váy đuôi, thân bình và đáy vòm cùng gặp nhau tại một vòng hàn.",
        "Thân trụ muốn phình ra, còn mép vòm lại muốn co vào, nên cả hai phải uốn để đi cùng nhau.",
        "Vì vậy đáy vòm và đoạn thân dưới cùng được làm dày hơn phần còn lại.",
        "Kỹ sư còn chia lưới mịn dần ở đó: con số thật thì đứng yên, con số giả thì tăng mãi.",
        "Một góc khoét nhọn tuyệt đối là thứ giả như thế, nên người ta luôn bo tròn mọi góc cửa.",
      ],
      en: [
        "In the middle of a smooth sheet, stress is tame and easy to guess. Trouble lives where sheets meet.",
        "At the foot of the oxygen tank, the skirt, the barrel and the bottom dome all meet in one ring of weld.",
        "The barrel wants to swell while the rim of the dome wants to shrink, so both must bend to stay together.",
        "That is why the bottom dome and the lowest course of the barrel are made thicker than the rest.",
        "Engineers also refine the mesh there again and again: a real number settles, a false one keeps climbing.",
        "A perfectly sharp cut corner is such a false one, so every door corner is made round.",
      ],
    },
    {
      id: "squeeze", cam: "bay", fea: { moment: "cut", g: 4, p: 6, show: "s", cut: false },
      title: L("Ép một lon rỗng", "Squeezing an empty can"),
      src: L("Peterson, Seide và Weingarten, NASA SP-8007, 1968", "Peterson, Seide and Weingarten, NASA SP-8007, 1968"),
      vi: [
        "Khi tăng tốc, phần trên của con tàu đè xuống phần dưới. Vách mỏng bị ép dọc theo thân.",
        "Vách mỏng chịu kéo rất giỏi, nhưng bị ép thì có thể gập thành sóng từ lâu trước khi kim loại chịu thua.",
        "Đó là mất ổn định: hình dạng đổ sụp, dù vật liệu vẫn còn khỏe.",
        "Lý thuyết cho vỏ trụ hoàn hảo một con số đẹp, nhưng vỏ thật luôn móp méo đôi chút.",
        "Các thí nghiệm do cơ quan vũ trụ Mỹ tổng kết cho thấy vỏ mỏng cỡ này chỉ chịu được chừng một phần năm.",
        "Vì thế người ta gắn gân dọc và vành tròn, hoặc giữ áp suất bên trong để vách luôn căng.",
      ],
      en: [
        "Under acceleration the upper part of the ship bears down on the lower part. The thin wall is squeezed along its length.",
        "A thin wall is very good at being pulled, but when squeezed it can fold into waves long before the metal gives up.",
        "That is buckling: the shape collapses while the material is still strong.",
        "Theory gives a fine number for a perfect cylinder, but a real shell is always a little bent out of true.",
        "Tests gathered by the American space agency show that a shell this thin carries only about a fifth of it.",
        "So builders add stringers and rings, or keep pressure inside so that the wall stays tight.",
      ],
    },
    {
      id: "belly", cam: "belly", fea: { moment: "entry", g: 1.6, p: 2, cut: false },
      title: L("Nằm bụng xuống khí quyển", "Falling belly first"),
      src: L("Allen và Eggers, NACA Report 1381, 1958", "Allen and Eggers, NACA Report 1381, 1958"),
      vi: [
        "Lúc trở về, con tàu nằm ngang để cả cái bụng cản không khí và hãm bớt tốc độ.",
        "Không khí ép lên nửa dưới, còn khối lượng con tàu lại muốn lao tiếp, nên thân bị uốn như một cây dầm.",
        "Cùng lúc ấy, mặt bụng nóng lên và nở ra, còn mặt lưng vẫn mát.",
        "Kim loại nở bên nóng mà bị bên nguội níu lại, nên sinh ra ứng suất nhiệt rất lớn.",
        "Cả con tàu cong đi một chút, như một quả chuối, và hình vẽ phóng to độ cong ấy cho dễ thấy.",
        "Chỗ nối bị nung có thể chảy dẻo một chút, nhưng đó chưa phải mối hàn gãy: kim loại nhường ra một lần, ứng suất nhiệt dịu đi, và các chuyến sau nó lại đàn hồi.",
        "Chỉ khi ứng suất dao động quá hai lần sức chịu chảy thì nó mới chảy đi chảy lại mỗi chuyến, rồi nứt vì mỏi.",
        "Vì vậy tấm chắn nhiệt không chỉ giữ cho thép khỏi mềm, mà còn giữ cho con tàu khỏi vênh.",
      ],
      en: [
        "On the way home the ship lies flat, so that its whole belly catches the air and slows it down.",
        "The air presses on the lower half while the mass of the ship wants to carry on, so the hull bends like a beam.",
        "At the same time the belly grows hot and expands, while the back stays cool.",
        "The hot side wants to grow and the cool side holds it back, and that builds up great thermal stress.",
        "The whole ship bows a little, like a banana, and the picture enlarges that bend so you can see it.",
        "A heated joint may yield a little, but that is not a broken weld: the metal gives way once, the thermal stress eases, and on later flights it springs as before.",
        "Only when the stress swings by more than twice what it takes to yield does it give again on every flight, and then it cracks from fatigue.",
        "So the heat shield does more than keep the steel from softening: it keeps the ship from warping.",
      ],
    },
    {
      id: "break", cam: "full", fea: { moment: "fill", p: 6, brk: 9000 },
      title: L("Bơm cho đến khi vỡ", "Pumping until it bursts"),
      src: L("Gordon, Structures: or Why Things Don't Fall Down, 1978", "Gordon, Structures: or Why Things Don't Fall Down, 1978"),
      vi: [
        "Người làm tên lửa có lúc cố ý bơm một bình thử cho đến khi nó vỡ, để biết giới hạn thật nằm ở đâu.",
        "Ta làm điều đó ở đây, bằng cách tăng dần áp suất và sức nặng chất lỏng.",
        "Chỗ căng nhất sẽ chịu thua trước, và thường đó là một đường hàn ở phần thấp của bình ô-xy, nơi chất lỏng đè mạnh nhất.",
        "Vết rách chạy vuông góc với lực kéo lớn nhất, và khí trong bình phụt ra theo nó.",
        "Phép tính này coi vật liệu luôn đàn hồi, nên từ lúc kim loại chảy dẻo trở đi, nó chỉ còn là ước lượng.",
        "Thép chảy dẻo biết dàn bớt ứng suất sang chỗ bên cạnh, điều mà chỉ một phép tính phi tuyến mới theo được.",
      ],
      en: [
        "Rocket builders sometimes pump up a test tank on purpose until it bursts, to learn where the true limit lies.",
        "We do the same here, by raising the pressure and the weight of the liquid step by step.",
        "The most strained place gives way first, often a weld low in the oxygen tank, where the liquid presses hardest.",
        "The tear runs square to the greatest pull, and the gas in the tank rushes out along it.",
        "This calculation treats the metal as forever springy, so once the metal yields, it is only an estimate.",
        "Yielding steel can hand some of the stress to its neighbours, which only a nonlinear analysis can follow.",
      ],
    },
  ];
  root.ShipScripts = root.ShipScripts || {};
  root.ShipScripts["ship-fea"] = list;
  if (typeof module === "object" && module.exports) module.exports = list;
})(typeof window !== "undefined" ? window : globalThis);
