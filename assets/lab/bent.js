/* SKY-200, SKY-250: the entry of the black hole scene; the scene itself is assets/lab/tide.js.
   (The wormhole has its own file, worm.js, since SKY-251.) */
(function () {
  "use strict";
  const L = (vi, en) => ({ vi, en });

  function buildHole(ctx) { return window.LabTide.build(ctx); }

  window.LabBent = [
    { id: "hole", kind: "mod", icon: "M12 8.500a3.500 3.500 0 100 7 3.500 3.500 0 000-7zM2.500 13.500c3-3.500 16-6 19-2.500-1 4-15 6.500-19 2.500z", name: L("Hố đen xé sao", "Black hole tears a star"), build: buildHole },
  ];
})();
