// Booca 3D muscle figure (model + textures from Booca All Sports, CC BY 4.0, credit Booca, Inc.)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const host = document.getElementById('muscle3d');
host.textContent='Loading 3D…';
window.addEventListener('error',e=>{host.dataset.error=e.message});
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); // was 2 = 4x pixels on phones, main GPU cost
host.textContent='';host.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xeef0ee);
const camera = new THREE.PerspectiveCamera(38, 0.62, 0.1, 50);
camera.position.set(1.55, 1.25, 2.9);
camera.lookAt(0, 0.82, 0);
scene.add(new THREE.HemisphereLight(0xffffff, 0x9aa39c, 1.15));
const sun = new THREE.DirectionalLight(0xffffff, 2.0); sun.position.set(2, 4, 3); scene.add(sun);
const fill = new THREE.DirectionalLight(0xdfe8ff, 0.7); fill.position.set(-3, 2, -2); scene.add(fill);
const grid = new THREE.GridHelper(4, 16, 0xc9cec9, 0xd8dcd8); grid.position.y = 0.001; scene.add(grid);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshStandardMaterial({ color: 0xe6e9e6 }));
floor.rotation.x = -Math.PI / 2; scene.add(floor);

function resize() {
  const w = host.clientWidth || 200, h = host.clientHeight || 320;
  renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(host); resize();

const bones = {}; let ready = false;
// muscle heat uniforms, updated from Prime Coach phase data
const heat = { quad: { value: 0.68 }, ham: { value: 0.24 }, glute: { value: 0.32 },
               calf: { value: 0.28 }, back: { value: 0.62 }, abs: { value: 0.06 } };

new GLTFLoader().load('assets/muskel.glb', gltf => {
  const model = gltf.scene; scene.add(model);
  model.traverse(o => { if (o.isBone) bones[o.name] = o; });
  const tex = new THREE.TextureLoader();
  const map = tex.load('assets/muskel_c.webp'); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const normalMap = tex.load('assets/muskel_n.webp');
  model.traverse(o => {
    if (!o.isSkinnedMesh) return;
    // per-vertex muscle region from dominant bone + local position/normal
    const g = o.geometry, pos = g.attributes.position, nor = g.attributes.normal,
          si = g.attributes.skinIndex, sw = g.attributes.skinWeight, n = pos.count;
    const region = new Float32Array(n); // 0 none 1 quad 2 ham 3 glute 4 calf 5 back 6 abs
    const boneNames = o.skeleton.bones.map(b => b.name);
    for (let i = 0; i < n; i++) {
      let bi = si.getX(i), bw = sw.getX(i);
      for (const [idx, w] of [[si.getY(i), sw.getY(i)], [si.getZ(i), sw.getZ(i)], [si.getW(i), sw.getW(i)]])
        if (w > bw) { bw = w; bi = idx; }
      const bn = boneNames[bi] || '', z = pos.getZ(i), y = pos.getY(i);
      if (/UpLeg/.test(bn)) region[i] = z > -0.02 ? 1 : 2;
      else if (/LeftLeg|RightLeg/.test(bn)) region[i] = z < 0.0 ? 4 : 0;
      else if (/Hips/.test(bn)) region[i] = z < -0.03 ? 3 : 6;
      else if (/Spine/.test(bn)) region[i] = z < -0.02 ? 5 : 6;
    }
    g.setAttribute('region', new THREE.BufferAttribute(region, 1));
    const mat = new THREE.MeshStandardMaterial({ map, normalMap, roughness: 0.62 });
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { uQuad: heat.quad, uHam: heat.ham, uGlute: heat.glute,
                                   uCalf: heat.calf, uBack: heat.back, uAbs: heat.abs });
      sh.vertexShader = 'attribute float region; varying float vRegion;\n' +
        sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRegion = region;');
      sh.fragmentShader = ('varying float vRegion; uniform float uQuad,uHam,uGlute,uCalf,uBack,uAbs;\n' +
        'vec3 heatCol(float v){ return mix(vec3(0.15,0.25,0.95), vec3(0.95,0.12,0.08), clamp(v*1.25,0.,1.)); }\n') +
        sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
          float hv = vRegion<0.5 ? -1.0 : vRegion<1.5 ? uQuad : vRegion<2.5 ? uHam :
                     vRegion<3.5 ? uGlute : vRegion<4.5 ? uCalf : vRegion<5.5 ? uBack : uAbs;
          if (hv >= 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, heatCol(hv), clamp(hv,0.,1.)*0.55);`);
    };
    o.material = mat; o.frustumCulled = false;
  });
  ready = true; host.dataset.ready = '1';
}, undefined, e => { host.dataset.error = String(e); });

const B = n => bones['m_' + n];
let depth = 0.85, shown = 0.85;
const smoothDir = {}; let smoothLean = null;
// Aim a bone so the direction to its child matches a WORLD-space target
// direction. Euler guessing on this rig produced asymmetric arms (one
// forward, one across the body); quaternion aiming is exact and symmetric.
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _qp = new THREE.Quaternion();
function aim(bone, child, dir) {
  bone.updateWorldMatrix(true, false); child.updateWorldMatrix(true, false);
  bone.getWorldPosition(_v1); child.getWorldPosition(_v2);
  _v2.sub(_v1).normalize();
  _q.setFromUnitVectors(_v2, dir.clone().normalize());       // world-space alignment
  bone.parent.getWorldQuaternion(_qp);
  bone.quaternion.premultiply(_qp.clone().invert().multiply(_q).multiply(_qp));
  bone.updateWorldMatrix(false, true);
}
function pose(p, mirror, casual = false, now = 0) {
  if (!ready) return;
  const hips = B('Hips');
  const sway = casual ? Math.sin(now * 0.0008) * 0.012 : 0; // idle weight shift
  hips.position.set(sway, 1.002 - 0.40 * p, -0.018 - 0.20 * p);
  // Trunk: normal squat reference (Booca Kniebeuge, thighs horizontal at
  // bottom) leans ~35-40° total; mirror mode uses the user's real lean.
  let lean = casual ? 0.04 + Math.sin(now * 0.0011) * 0.015 // relaxed upright, breathing
    : mirror && typeof mirror.trunk === 'number'
    ? THREE.MathUtils.clamp(mirror.trunk, 0, 70) * Math.PI / 180
    : 0.66 * p;
  smoothLean = smoothLean == null ? lean : smoothLean + (lean - smoothLean) * (casual ? 0.08 : 0.5);
  lean = smoothLean;
  hips.rotation.set(lean * 0.52, 0, 0);
  B('Spine').rotation.set(lean * 0.22, 0, 0);
  B('Spine1').rotation.set(lean * 0.16, 0, 0);
  B('Spine2').rotation.set(lean * 0.10, 0, 0);
  B('Neck').rotation.set(-lean * 0.45, 0, 0);
  B('Head').rotation.set(-lean * 0.22, 0, 0);
  for (const s of ['Left', 'Right']) {
    B(s + 'UpLeg').rotation.set(-1.62 * p, 0, 0);
    B(s + 'Leg').rotation.set(1.48 * p, 0, 0);
    B(s + 'Foot').rotation.set(-0.28 * p, 0, 0);
  }
  // Arms — normal bodyweight squat: hanging at the sides when standing,
  // reaching straight forward at shoulder height as counterbalance at the
  // bottom, elbows nearly straight, both sides mirrored. In mirror mode
  // the user's own shoulder→elbow / elbow→wrist directions drive them.
  for (const s of ['Left', 'Right']) {
    const out = s === 'Left' ? 1 : -1;
    const arm = B(s + 'Arm'), fore = B(s + 'ForeArm'), hand = B(s + 'Hand');
    arm.rotation.set(0, 0, 0); fore.rotation.set(0, 0, 0);
    let upper, lower;
    const md = !casual && mirror && mirror.arms && mirror.arms[s];
    if (md) { upper = new THREE.Vector3(...md[0]); lower = new THREE.Vector3(...md[1]); }
    else if (casual) { // arms hang relaxed, slight elbow bend, hands a touch forward
      upper = new THREE.Vector3(out * 0.17, -1, 0.07);
      lower = new THREE.Vector3(out * 0.11, -0.94, 0.30);
    } else {
      upper = new THREE.Vector3(out * 0.10, -1 + 0.92 * p, 0.95 * p);
      lower = new THREE.Vector3(out * 0.08, -1 + 0.97 * p, 1.0 * p);
    }
    // Direction smoothing: EMA + renormalize, so landmark jitter doesn't
    // make the arms flash between poses. Fast deliberate moves still pass.
    const sm = smoothDir[s] || (smoothDir[s] = { u: upper.clone(), l: lower.clone() });
    const aU = casual ? 0.08 : sm.u.angleTo(upper) > 0.5 ? 0.8 : 0.55;
    const aL = casual ? 0.08 : sm.l.angleTo(lower) > 0.5 ? 0.8 : 0.55;
    sm.u.lerp(upper, aU).normalize(); sm.l.lerp(lower, aL).normalize();
    aim(arm, fore, sm.u);
    aim(fore, hand, sm.l);
  }
}
function tick() {
  requestAnimationFrame(tick);
  const t = window.__prime || {};
  if (typeof t.depth === 'number') depth = t.casual ? 0 : t.depth;
  if (t.act) { // % of max -> 0..1, smoothed
    const set = (u, v) => { if (typeof v === 'number') u.value += (v / 100 - u.value) * (t.casual ? 0.08 : 0.15); };
    set(heat.quad, t.act.quadrizeps); set(heat.ham, t.act.hamstrings); set(heat.glute, t.act.gluteus);
    set(heat.calf, t.act.wade); set(heat.back, t.act.strecker); set(heat.abs, t.act.bauch);
  }
  shown += (depth - shown) * (t.casual ? 0.07 : Math.abs(depth - shown) > 0.25 ? 0.65 : 0.45); // casual eases in slowly, tracking stays tight
  if (t.view === 'front') { camera.position.set(0, 1.05, 3.4); camera.lookAt(0, 0.82, 0); }
  else if (t.view === 'side') { camera.position.set(3.4, 1.0, 0.15); camera.lookAt(0, 0.78, 0); }
  else if (t.mirror && t.calibrating) { camera.position.set(0.7, 1.1, 3.7); camera.lookAt(0, 0.42, 0); } // figure raised above calibration panel, head in frame
  else if (t.mirror) { camera.position.set(0.9, 1.2, 3.2); camera.lookAt(0, 0.82, 0); }
  else { camera.position.set(1.55, 1.25, 2.9); camera.lookAt(0, 0.82, 0); }
  pose(shown, t.mirror && !t.casual ? t.pose : null, !!t.casual, performance.now());
  if (ready && location.search.includes('debug')) {
    const wp = n => { const v = new THREE.Vector3(); B(n).getWorldPosition(v); return [v.x, v.y, v.z].map(x => +x.toFixed(3)); };
    host.dataset.debug = JSON.stringify({ p: +shown.toFixed(2),
      LA: wp('LeftArm'), LF: wp('LeftForeArm'), LH: wp('LeftHand'),
      RA: wp('RightArm'), RF: wp('RightForeArm'), RH: wp('RightHand') });
  }
  renderer.render(scene, camera);
}
tick();
