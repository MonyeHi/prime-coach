# Prime Coach

Prime Coach — squat-only form MVP. Camera / record / upload analysed on-device with MediaPipe Pose Landmarker Lite (tasks-vision WASM, GPU delegate, VIDEO mode). Random demo motion is synthetic test input through the same landmark -> angle -> cue pipeline. History in localStorage. Offline after first load via service worker cache (app + model/WASM runtime-cached).

## Booca reference

Incorporates the squat (Kniebeuge) entry from [Booca All Sports](https://github.com/marcohildebrandmh-ops/booca-all-sports) by Booca, Inc. (booca.org): per-phase (lowering/bottom/rising/top) muscle values (% of max strength, 25 muscle groups), measured/partially-backed labels, and technique faults, shown beside your live joint angles with a reference ghost. Your phase is detected from knee angle/velocity; muscle bars follow that phase.

Licence: Booca data is CC BY 4.0 (credit Booca, Inc.), Booca code Apache-2.0. `booca-squat.json` is adapted from Booca's `app/a/daten.json` (squat entry extracted; phase/muscle labels translated in the UI). The 3D muscle figure (`assets/muskel.glb`, `muskel_c.webp`, `muskel_n.webp`) is Booca's own model/textures, posed in Three.js by detected squat depth with per-phase heat tinting. Three.js is MIT-licensed (vendored in `assets/`). Muscle values describe Booca's reference motion, not your body — true engagement needs EMG. Not medical advice.
