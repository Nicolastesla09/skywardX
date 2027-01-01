# SKY-248 · Two depth ranges for one orbital camera

A 48 m shuttle in a scene expressed in planetary radii can lose detail to floating point rounding. The overview uses a labelled point at the integrated position. As the camera follows it, the centre moves onto the vehicle before the camera closes the gap logarithmically. The local vertical follows the radius vector and the geometric dip is acos(R / r).

The planet stays in units of body radii. After drawing it, the renderer clears depth and draws the nearby hull in metres about its own origin, with the same viewing direction, field and panel offset. The measured bow-to-tail length is normalized to the fleet catalogue. This pass is only for a tracked ship between the surface and the viewer. The branch keeps Point Nemo's separate ascent renderer.
