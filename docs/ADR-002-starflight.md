# SKY-183 · Independent interstellar navigation

Preserve Journey scoring, checkpoints and Explore terrain flight. Add a dedicated entry for interstellar navigation. A double-precision position in galactic light-years drives both the chart and flight. Subtract the camera position before sending local objects to the GPU. Distances use the bundled catalogues, with Earth standing for the solar origin at this scale. Radius, gas depth, light, time and propulsion are illustrative. Do not feed compressed flight time to any scientific calculator.

Share the bundled Three.js, film renderer, star material, nebula volumes and native speech bridge. Keep large assets off the initial sky page. Preserve asset credits and expose simulator assumptions in the UI. No external data, accounts or microphone are required for play.

## SKY-188 · Cameras

The observer uses the same navigation state in all three views. Keep the exterior in metres and render it after the distant background. Apply the same relative rotation to the sky and the chase camera. The lag is disabled for reduced motion, scanning and jumps. Use the existing Journey ship and engine rig. Load the geometry only on demand and keep cockpit flight available when a model cannot be loaded. The shared GLB reader returns vertex colours only if requested.

## SKY-189 · Point Nemo

Use separate craft for the sea departure and interstellar exploration. A common launch profile drives animation, pressure, vibration and synthesized wind. Keep the chart in catalogue light-years and make fictional range limits explicit. The interactive sequence stays in the same WebGL context. See [art direction and simulation limits](POINT-NEMO.md).

## SKY-193 · Akasha living hull

Treat Akasha as game lore. Replace the painted metal plates of the four flight vehicles with swept shells, overlapping ribs and a shared procedural skin. Keep the carrier on Earth. Give each vessel independent damage, repair stock and an inherited fictional trait. A jump or a simulated impact opens the same fissure shown in close-up and chase views. Atmospheric pressure drives Elytra's stress during launch. Inspection uses the existing renderer while flight is paused. No biological protocol or engineering performance is implied.

## SKY-194 · Verify the desktop after the focus transition

The desktop layout test must measure the selected planet after the renderer has focused it. Software WebGL can still present the first frame after a fixed wall-clock delay. Release the completed phone scene, then wait until the renderer reports Saturn and its rendered timestamp reaches the transition deadline. The position and card-width assertions stay independent of that wait. No changes to flight or camera code.

## SKY-244 · Compact chart

Use one scale at a time in the small display. Within the magnified section a tick marks the cut, a disc marks the real endpoint and the ship position uses the same distance fraction as the large chart inset. Keep km/s or percent of c on the narrow speed display. Clock and journey values still come from the course.
