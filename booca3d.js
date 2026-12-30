// Booca 3D muscle figure (model + textures from Booca All Sports, CC BY 4.0, credit Booca, Inc.)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const host = document.getElementById('muscle3d');
host.textContent='Loading 3D…';
window.addEventListener('error',e=>{host.dataset.error=e.message});
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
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
  const map = tex.load('assets/muskel_c.webp'); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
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
function pose(p) {
  if (!ready) return;
  const hips = B('Hips');
  hips.position.set(0, 1.002 - 0.40 * p, -0.018 - 0.20 * p);
  hips.rotation.x = 0.38 * p;
  for (const s of ['Left', 'Right']) {
    B(s + 'UpLeg').rotation.x = -1.62 * p;
    B(s + 'Leg').rotation.x = 1.48 * p;
    B(s + 'Foot').rotation.x = -0.28 * p;
    const arm = B(s + 'Arm'), fore = B(s + 'ForeArm');
    // Bind pose is a T-pose (arms along ±X). Z brings the arm down to the
    // side (keep ~constant, slightly out); X then swings it forward as a
    // counterbalance as depth increases. Previously Z shrank with depth,
    // which raised the arms back out sideways.
    // X must also cancel the trunk pitch (hips+spine ≈ +0.74p), otherwise
    // the forward lean rotates the hanging arms backward.
    arm.rotation.set(-(0.08 + 1.85 * p), 0, (s === 'Left' ? -1 : 1) * 1.48);
    // Elbow: slight natural bend. Forearm runs along ±X, so bend is around
    // Y (rotation.x would only twist it).
    fore.rotation.set(0, (s === 'Left' ? -1 : 1) * (0.04 + 0.04 * p), 0);
  }
  B('Spine').rotation.x = 0.16 * p; B('Spine1').rotation.x = 0.12 * p; B('Spine2').rotation.x = 0.08 * p;
  B('Neck').rotation.x = -0.30 * p; B('Head').rotation.x = -0.15 * p;
}
function tick() {
  requestAnimationFrame(tick);
  const t = window.__prime || {};
  if (typeof t.depth === 'number') depth = t.depth;
  if (t.act) { // % of max -> 0..1, smoothed
    const set = (u, v) => { if (typeof v === 'number') u.value += (v / 100 - u.value) * 0.12; };
    set(heat.quad, t.act.quadrizeps); set(heat.ham, t.act.hamstrings); set(heat.glute, t.act.gluteus);
    set(heat.calf, t.act.wade); set(heat.back, t.act.strecker); set(heat.abs, t.act.bauch);
  }
  shown += (depth - shown) * 0.18;
  pose(shown);
  renderer.render(scene, camera);
}
tick();
