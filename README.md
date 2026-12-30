# Prime Coach

Prime Coach — squat-only form MVP. Camera / record / upload analysed on-device with MediaPipe Pose Landmarker Lite (tasks-vision WASM, GPU delegate, VIDEO mode). Random demo motion is synthetic test input through the same landmark -> angle -> cue pipeline. History in localStorage. Offline after first load via service worker cache (app + model/WASM runtime-cached).

Reference-motion idea inspired by Booca All Sports (Apache-2.0) — credit Booca. Not medical advice; muscle engagement needs EMG, camera only infers.
