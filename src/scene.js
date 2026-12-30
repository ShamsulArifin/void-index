import * as THREE from 'three';

const THEME_COLORS = {
  green: 0x33ff88,
  amber: 0xffb347,
  cyan: 0x5ce8ff,
  light: 0x1b4332,
  dark: 0xc4d4e2,
};
const THEME_BG = {
  green: 0x040806,
  amber: 0x0a0703,
  cyan: 0x03080b,
  light: 0xe7e3d5,
  dark: 0x0b0e12,
};

const NODE_PALETTE = [
  '#33ff88', '#5ce8ff', '#ffb347', '#ff7ab6', '#a78bfa', '#ffe66d',
  '#ff6b6b', '#4ade80', '#63e6ff', '#ff9f43', '#e879f9', '#7c9cff',
  '#9ef01a', '#2dd4bf', '#fb7185', '#facc15', '#c084fc', '#38bdf8',
  '#f472b6', '#a3e635', '#f97316', '#22d3ee', '#f43f5e', '#bef264',
];

function hashString(value) {
  let h = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function circlePoints(radius, segments = 56) {
  const pts = [];
  for (let i = 0; i <= segments; i += 1) {
    const a = (i / segments) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0));
  }
  return pts;
}

function lineGeometryFromSolid(solid, rotX = 0, rotY = 0) {
  const edges = new THREE.EdgesGeometry(solid);
  const src = edges.attributes.position.array;
  const out = new Float32Array(src.length);
  const v = new THREE.Vector3();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rotX, rotY, 0));
  for (let i = 0; i < src.length; i += 3) {
    v.set(src[i], src[i + 1], src[i + 2]).applyQuaternion(q);
    out[i] = v.x;
    out[i + 1] = v.y;
    out[i + 2] = v.z;
  }
  edges.dispose();
  solid.dispose();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(out, 3));
  return geo;
}

function mergeLineGeometries(list) {
  let total = 0;
  for (const geo of list) total += geo.attributes.position.array.length;
  const merged = new Float32Array(total);
  let offset = 0;
  for (const geo of list) {
    merged.set(geo.attributes.position.array, offset);
    offset += geo.attributes.position.array.length;
    geo.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(merged, 3));
  return out;
}

function buildNodeGeometry(variant, seed) {
  const rand = mulberry32(seed);
  const s = 0.86 + rand() * 0.28;
  let parts;

  switch (variant % 12) {
    case 0: // Faceted icosahedron
      parts = [lineGeometryFromSolid(new THREE.IcosahedronGeometry(0.95 * s, 0))];
      break;
    case 1: // Sharp octahedron + cross ring
      parts = [
        lineGeometryFromSolid(new THREE.OctahedronGeometry(1.1 * s, 0)),
        lineGeometryFromSolid(new THREE.TorusGeometry(1.25 * s, 0.03, 3, 24), Math.PI / 2),
      ];
      break;
    case 2: // Tetrahedron with inner inverted tetrahedron
      parts = [
        lineGeometryFromSolid(new THREE.TetrahedronGeometry(1.25 * s, 0)),
        lineGeometryFromSolid(new THREE.TetrahedronGeometry(0.7 * s, 0), Math.PI, Math.PI / 4),
      ];
      break;
    case 3: // Dodecahedron
      parts = [lineGeometryFromSolid(new THREE.DodecahedronGeometry(0.9 * s, 0))];
      break;
    case 4: // Nested cubes
      parts = [
        lineGeometryFromSolid(new THREE.BoxGeometry(1.3 * s, 1.3 * s, 1.3 * s)),
        lineGeometryFromSolid(new THREE.BoxGeometry(0.8 * s, 0.8 * s, 0.8 * s), 0, Math.PI / 4),
      ];
      break;
    case 5: // Torus lattice
      parts = [lineGeometryFromSolid(new THREE.TorusGeometry(0.92 * s, 0.3 * s, 6, 12))];
      break;
    case 6: // Torus knot
      parts = [lineGeometryFromSolid(new THREE.TorusKnotGeometry(0.6 * s, 0.17 * s, 28, 4, 2, 3))];
      break;
    case 7: // Hexagonal prism
      parts = [
        lineGeometryFromSolid(new THREE.CylinderGeometry(0.78 * s, 0.78 * s, 1.6 * s, 6)),
        lineGeometryFromSolid(new THREE.TorusGeometry(1.2 * s, 0.02, 3, 20), Math.PI / 2, 0),
      ];
      break;
    case 8: // Pentagonal pyramid + base ring
      parts = [
        lineGeometryFromSolid(new THREE.ConeGeometry(1.0 * s, 1.8 * s, 5)),
        lineGeometryFromSolid(new THREE.ConeGeometry(0.75 * s, 1.3 * s, 5), Math.PI),
      ];
      break;
    case 9: // Geodesic sphere
      parts = [lineGeometryFromSolid(new THREE.IcosahedronGeometry(0.95 * s, 1))];
      break;
    case 10: // Merkaba (interlocking tetrahedra)
      parts = [
        lineGeometryFromSolid(new THREE.TetrahedronGeometry(1.1 * s, 0)),
        lineGeometryFromSolid(new THREE.TetrahedronGeometry(1.1 * s, 0), Math.PI, 0),
      ];
      break;
    default: // Wireframe globe
      parts = [lineGeometryFromSolid(new THREE.SphereGeometry(0.95 * s, 8, 6))];
  }

  return mergeLineGeometries(parts);
}

function buildPortfolioGeometry() {
  const parts = [
    lineGeometryFromSolid(new THREE.IcosahedronGeometry(0.58, 0)),
    lineGeometryFromSolid(new THREE.TorusGeometry(1.02, 0.025, 3, 32), 0.35, 0),
    lineGeometryFromSolid(new THREE.TorusGeometry(1.18, 0.025, 3, 32), 1.2, 0.6),
    lineGeometryFromSolid(new THREE.TorusGeometry(0.88, 0.025, 3, 32), 0.8, 1.5),
  ];
  // Four small orbiting satellites
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2;
    const sat = new THREE.TetrahedronGeometry(0.14, 0);
    sat.translate(Math.cos(a) * 1.18, Math.sin(a * 2) * 0.42, Math.sin(a) * 1.18);
    parts.push(lineGeometryFromSolid(sat));
  }
  return mergeLineGeometries(parts);
}

function themeColorFor(baseColor, theme) {
  if (theme !== 'light') return baseColor.clone();
  const hsl = { h: 0, s: 0, l: 0 };
  baseColor.getHSL(hsl);
  return new THREE.Color().setHSL(hsl.h, Math.min(0.95, hsl.s * 1.15), 0.14);
}

function assignNodeColors(apps) {
  const shuffled = [...NODE_PALETTE];
  const rand = mulberry32(0x56f7a11);
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const used = new Set(apps.map((a) => String(a.accent || '').toLowerCase()).filter(Boolean));
  let cursor = 0;
  return apps.map((app) => {
    if (app.accent) return app.accent;
    while (cursor < shuffled.length && used.has(shuffled[cursor].toLowerCase())) cursor += 1;
    const color = shuffled[cursor % shuffled.length];
    used.add(color.toLowerCase());
    cursor += 1;
    return color;
  });
}

function makeLabel(text, subtitle, colorHex, lightMode = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.font = '600 36px "IBM Plex Mono", monospace';
  ctx.fillStyle = colorHex;
  ctx.shadowColor = colorHex;
  ctx.shadowBlur = lightMode ? 0 : 12;
  const trimmed = text.length > 22 ? `${text.slice(0, 21)}…` : text;
  ctx.fillText(`> ${trimmed.toUpperCase()}`, 16, 48);

  ctx.shadowBlur = 0;
  ctx.font = '400 22px "IBM Plex Mono", monospace';
  ctx.fillStyle = lightMode ? 'rgba(10, 28, 20, 0.92)' : 'rgba(215, 255, 235, 0.8)';
  ctx.fillText(subtitle.slice(0, 44), 16, 86);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    fog: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(5.0, 1.1, 1);
  return sprite;
}

export function createVoidScene(canvas, callbacks = {}) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let themeBlending = THREE.AdditiveBlending;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch {
    callbacks.onUnavailable?.();
    return null;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.setClearColor(0x040806, 1);

  // Phosphor persistence feedback pipeline (vector-CRT afterglow + subtle edge aberration)
  const postEnabled = !reducedMotion;
  const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const postScene = new THREE.Scene();
  const postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
  postScene.add(postQuad);
  const vertexShader = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const trailMaterial = new THREE.ShaderMaterial({
    uniforms: {
      tCurrent: { value: null },
      tPrev: { value: null },
      decay: { value: 0.84 },
      lightMode: { value: 0 },
    },
    vertexShader,
    fragmentShader: `
      uniform sampler2D tCurrent;
      uniform sampler2D tPrev;
      uniform float decay;
      uniform float lightMode;
      varying vec2 vUv;
      void main() {
        vec3 cur = texture2D(tCurrent, vUv).rgb;
        vec3 prev = texture2D(tPrev, vUv).rgb;
        vec3 darkTrail = max(cur, prev * decay);
        vec3 lightTrail = min(cur, prev + (1.0 - prev) * (1.0 - decay));
        gl_FragColor = vec4(mix(darkTrail, lightTrail, lightMode), 1.0);
      }
    `,
    depthTest: false,
    depthWrite: false,
  });
  const displayMaterial = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null } },
    vertexShader,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      varying vec2 vUv;
      void main() {
        vec2 d = vUv - 0.5;
        float r2 = dot(d, d);
        vec2 off = d * r2 * 0.010;
        float r = texture2D(tDiffuse, vUv + off).r;
        float g = texture2D(tDiffuse, vUv).g;
        float b = texture2D(tDiffuse, vUv - off).b;
        vec3 lin = vec3(r, g, b);
        vec3 srgb = mix(lin * 12.92, 1.055 * pow(lin, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), lin));
        gl_FragColor = vec4(srgb, 1.0);
      }
    `,
    depthTest: false,
    depthWrite: false,
  });
  let rtScene = null;
  let rtFeedbackA = null;
  let rtFeedbackB = null;

  function makeTarget(w, h, depth = false) {
    const target = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: depth,
    });
    target.texture.colorSpace = THREE.NoColorSpace;
    return target;
  }

  function sizePostTargets() {
    if (!postEnabled) return;
    const pr = renderer.getPixelRatio();
    const w = Math.max(1, Math.floor(window.innerWidth * pr));
    const h = Math.max(1, Math.floor(window.innerHeight * pr));
    rtScene?.dispose();
    rtFeedbackA?.dispose();
    rtFeedbackB?.dispose();
    rtScene = makeTarget(w, h, true);
    rtFeedbackA = makeTarget(w, h);
    rtFeedbackB = makeTarget(w, h);
  }
  sizePostTargets();

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x040806, 0.03);

  const camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.1, 260);

  const root = new THREE.Group();
  scene.add(root);
  const connectionGroup = new THREE.Group();
  root.add(connectionGroup);


  // Infinite-feel seamless hexagonal floor: shaded tiles rising & descending in ripples
  const HEX_R = 0.9;
  const HEX_COLS = 110;
  const HEX_ROWS = 110;
  const HEX_RADIUS = 92;
  const HEX_DX = Math.sqrt(3) * HEX_R * 1.005;
  const HEX_DZ = 1.5 * HEX_R * 1.005;
  const VOXEL_BASE_Y = -10;
  // CylinderGeometry with 6 sides gives a pointy-top hexagon in the XZ plane.
  const voxelGeo = new THREE.CylinderGeometry(HEX_R * 1.005, HEX_R * 1.005, 1, 6, 1, false);
  voxelGeo.translate(0, 0.5, 0);
  const voxelMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.62,
    metalness: 0.18,
    flatShading: true,
    transparent: false,
    depthWrite: true,
  });
  const floorShadeBase = { green: 0.46, amber: 0.46, cyan: 0.46, light: 0.85, dark: 0.62 };
  const voxelFloor = new THREE.InstancedMesh(voxelGeo, voxelMat, HEX_COLS * HEX_ROWS);
  voxelFloor.frustumCulled = false;
  voxelFloor.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(voxelFloor);

  // Physically-inspired three-point rig + central hub glow
  const hemiLight = new THREE.HemisphereLight(0xcfe8ff, 0x0a1210, 0.72);
  scene.add(hemiLight);
  const voxelKeyLight = new THREE.DirectionalLight(0xfff6e8, 1.55);
  voxelKeyLight.position.set(22, 40, 18);
  scene.add(voxelKeyLight);
  const voxelRimLight = new THREE.DirectionalLight(0x66ffbb, 0.5);
  voxelRimLight.position.set(-24, 16, -20);
  scene.add(voxelRimLight);
  const hubLight = new THREE.PointLight(THEME_COLORS.green, 3.2, 52, 1.5);
  hubLight.position.set(0, 1.5, 0);
  scene.add(hubLight);

  const voxels = [];
  for (let iz = 0; iz < HEX_ROWS; iz += 1) {
    for (let ix = 0; ix < HEX_COLS; ix += 1) {
      const cx = (ix - (HEX_COLS - 1) / 2) * HEX_DX + (iz % 2 ? HEX_DX * 0.5 : 0);
      const cz = (iz - (HEX_ROWS - 1) / 2) * HEX_DZ;
      if (Math.hypot(cx, cz) > HEX_RADIUS) continue;
      voxels.push({ x: cx, z: cz, seed: (ix * 13 + iz * 7) % 11 });
    }
  }
  voxelFloor.count = voxels.length;
  const voxelDummy = new THREE.Object3D();
  const voxelColor = new THREE.Color();
  const floorPulses = [];

  function updateVoxelFloor(t, dt) {
    const baseColor = new THREE.Color(theme === 'light' ? 0xc2cfc0 : THEME_COLORS[theme]);
    for (let i = pulseWaves.length - 1; i >= 0; i -= 1) {
      const wave = pulseWaves[i];
      wave.t += dt / 1.4;
      if (wave.t >= 1) {
        scene.remove(wave.ring);
        wave.ring.geometry.dispose();
        wave.ring.material.dispose();
        pulseWaves.splice(i, 1);
      } else {
        wave.ring.scale.setScalar(1 + wave.t * 60);
        wave.ring.material.opacity = (1 - wave.t) * 0.7;
      }
    }
    for (let i = floorPulses.length - 1; i >= 0; i -= 1) {
      floorPulses[i] += dt / 1.6;
      if (floorPulses[i] >= 1) floorPulses.splice(i, 1);
    }

    const ox = voxelFloor.position.x;
    const oz = voxelFloor.position.z;
    const camX = camera.position.x;
    const camZ = camera.position.z;
    // Compensate for PBR lighting so fully faded tiles match the background exactly.
    const bgColor = new THREE.Color(THEME_BG[theme] ?? THEME_BG.green)
      .multiplyScalar(theme === 'light' ? 1.18 : 1.45);
    for (let i = 0; i < voxels.length; i += 1) {
      const v = voxels[i];
      const wx = v.x + ox;
      const wz = v.z + oz;
      const dist = Math.hypot(wx, wz);
      const distCam = Math.hypot(wx - camX, wz - camZ);
      const ft = Math.min(1, Math.max(0, (82 - distCam) / 56));
      const fade = ft * ft * (3 - 2 * ft);
      // Concentric ripple travelling outward from the world center
      const ripple = (Math.sin(dist * 0.68 - t * 2.6) * 0.5 + 0.5) * 1.95;
      const grain = Math.sin(v.seed * 2.3 + t * 0.7) * 0.14;
      const falloff = Math.exp(-dist * 0.016);
      let boost = 0;
      for (const waveT of floorPulses) {
        const radius = waveT * 82;
        const d = dist - radius;
        boost += Math.exp(-d * d * 0.05) * (1 - waveT) * 2.8;
      }
      const h = fade <= 0.001 ? 0.0001 : Math.max(0.1, (ripple + grain + 0.18) * falloff + boost);
      voxelDummy.position.set(v.x, VOXEL_BASE_Y, v.z);
      voxelDummy.scale.set(1, h, 1);
      voxelDummy.updateMatrix();
      voxelFloor.setMatrixAt(i, voxelDummy.matrix);

      const shade = floorShadeBase[theme] + Math.min(0.3, h * (theme === 'light' ? 0.12 : 0.16))
        + (boost > 0.2 ? Math.min(0.28, boost * 0.14) : 0);
      voxelColor.copy(baseColor).multiplyScalar(shade).lerp(bgColor, 1 - fade);
      voxelFloor.setColorAt(i, voxelColor);
    }
    voxelFloor.instanceMatrix.needsUpdate = true;
    if (voxelFloor.instanceColor) voxelFloor.instanceColor.needsUpdate = true;
  }

  // Star / data dust field
  const starCount = 1100;
  const positions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * 180;
    positions[i * 3 + 1] = (Math.random() - 0.2) * 85;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 180;
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const starMaterial = new THREE.PointsMaterial({
    color: THEME_COLORS.green,
    size: 0.11,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: themeBlending,
  });
  const stars = new THREE.Points(starGeometry, starMaterial);
  scene.add(stars);

  const nodes = new Map();
  const connections = [];
  const pulses = [];
  const pulseWaves = [];
  const pointerNorm = { x: 0, y: 0 };
  let orbitRings = [];
  let hasHub = false;
  const hitMeshes = [];
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const sphereGeo = new THREE.SphereGeometry(1.4, 8, 8);
  const hitMaterial = new THREE.MeshBasicMaterial({ visible: false });

  let theme = 'green';
  let hoveredId = null;
  let selectedId = null;
  let matchedIds = new Set();
  let focusTarget = new THREE.Vector3(0, 0, 0);
  const cameraTarget = new THREE.Vector3(0, 0, 0);
  let baseRadius = 35;
  let widthScale = 1;
  let defaultRadius = 35;
  const spherical = { theta: 0.35, phi: 1.0, radius: defaultRadius };
  const desired = { theta: 0.35, phi: 1.0, radius: defaultRadius };
  let dragging = false;
  let pointerMoved = false;
  let lastX = 0;
  let lastY = 0;
  let downX = 0;
  let downY = 0;
  let velocityTheta = 0;
  let velocityPhi = 0;
  const clock = new THREE.Clock();

  function updateDefaultRadius(snap = false) {
    defaultRadius = baseRadius * widthScale;
    if (!selectedId) {
      desired.radius = defaultRadius;
      if (snap) spherical.radius = defaultRadius;
    }
  }

  function disposeNode(node) {
    root.remove(node.group);
    node.group.traverse((obj) => {
      if (obj.geometry && obj.geometry !== sphereGeo) obj.geometry.dispose();
      if (obj.material) {
        if (obj.material.map) obj.material.map.dispose();
        obj.material.dispose();
      }
    });
  }

  function clearConnections() {
    for (const conn of connections) {
      connectionGroup.remove(conn.line);
      conn.line.geometry.dispose();
      conn.line.material.dispose();
    }
    connections.length = 0;
    for (const pulse of pulses) {
      connectionGroup.remove(pulse.mesh);
      pulse.mesh.geometry.dispose();
      pulse.mesh.material.dispose();
    }
    pulses.length = 0;
  }

  function buildConnections(apps) {
    clearConnections();
    if (apps.length < 2) return;
    const ids = apps.map((a) => a.id);
    const positions = ids.map((id) => nodes.get(id).group.position);
    const edgeKeys = new Set();
    const edges = [];
    const dist = (i, j) => positions[i].distanceTo(positions[j]);
    const addEdge = (i, j, primary = false) => {
      if (i === j) return;
      const key = i < j ? `${i}:${j}` : `${j}:${i}`;
      if (edgeKeys.has(key)) return;
      edgeKeys.add(key);
      edges.push([i, j, primary]);
    };

    const hubIdx = hasHub ? ids.indexOf('void-index') : -1;
    if (hubIdx >= 0) {
      // Star topology: every satellite links directly to the central hub.
      for (let i = 0; i < ids.length; i += 1) {
        if (i !== hubIdx) addEdge(hubIdx, i, true);
      }
      // A few outer ring links for mesh depth.
      const others = ids.map((_, i) => i).filter((i) => i !== hubIdx);
      const extra = Math.max(1, Math.floor(others.length / 3));
      for (let k = 0; k < extra; k += 1) {
        addEdge(others[(k * 3) % others.length], others[(k * 3 + 1) % others.length], false);
      }
    } else {
      // Minimum spanning tree: guarantees every node belongs to one connected network.
      const inTree = new Set([0]);
      while (inTree.size < ids.length) {
        let best = null;
        for (const i of inTree) {
          for (let j = 0; j < ids.length; j += 1) {
            if (inTree.has(j)) continue;
            const d = dist(i, j);
            if (!best || d < best.d) best = { i, j, d };
          }
        }
        if (!best) break;
        addEdge(best.i, best.j, inTree.size === ids.length - 1);
        inTree.add(best.j);
      }

      // Nearest-neighbour cross links give the network a mesh-like topology.
      const maxEdges = Math.min(ids.length * 2, 48);
      for (let i = 0; i < ids.length && edges.length < maxEdges; i += 1) {
        const nearest = positions
          .map((_, j) => ({ j, d: dist(i, j) }))
          .filter((x) => x.j !== i)
          .sort((a, b) => a.d - b.d)
          .slice(0, 2);
        for (const n of nearest) {
          if (edges.length >= maxEdges) break;
          addEdge(i, n.j, false);
        }
      }
    }

    edges.forEach(([i, j, isPrimary], index) => {
      const a = nodes.get(ids[i]);
      const b = nodes.get(ids[j]);
      const color = a.color.clone().lerp(b.color, 0.5)
        .lerp(new THREE.Color(theme === 'light' ? 0x16241c : 0xffffff), theme === 'light' ? 0.08 : 0.18);
      const baseOpacity = theme === 'light'
        ? (isPrimary ? 0.68 : 0.48)
        : (isPrimary ? 0.46 : 0.3);
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([positions[i], positions[j]]),
        new THREE.LineBasicMaterial({
          color,
          transparent: true,
          opacity: baseOpacity,
          depthWrite: false,
          blending: themeBlending,
          fog: false,
        }),
      );
      line.frustumCulled = false;
      connectionGroup.add(line);
      connections.push({ a: ids[i], b: ids[j], line, baseOpacity, isPrimary });

      if (index % 2 === 0 && pulses.length < 12) {
        const pulse = new THREE.Mesh(
          new THREE.SphereGeometry(0.09, 6, 6),
          new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: 0.9,
            depthWrite: false,
            blending: themeBlending,
            fog: false,
          }),
        );
        connectionGroup.add(pulse);
        pulses.push({ mesh: pulse, a: ids[i], b: ids[j], t: (index * 0.37) % 1, speed: 0.22 + (index % 4) * 0.06 });
      }
    });
  }

  function setApps(apps) {
    clearConnections();
    for (const ring of orbitRings) root.remove(ring);
    orbitRings = [];
    for (const node of nodes.values()) disposeNode(node);
    nodes.clear();
    hitMeshes.length = 0;
    matchedIds = new Set(apps.map((a) => a.id));

    hasHub = apps.some((a) => a.id === 'void-index');
    const ringCount = hasHub ? Math.max(1, Math.min(3, Math.ceil((apps.length - 1) / 4))) : 0;
    for (let k = 0; k < ringCount; k += 1) {
      const ring = new THREE.Group();
      ring.userData.speed = (k % 2 ? -1 : 1) * (0.048 + k * 0.018);
      root.add(ring);
      orbitRings.push(ring);
    }

    baseRadius = Math.max(35, 35 * Math.sqrt(apps.length / 8));
    updateDefaultRadius(true);
    const compactLabels = apps.length > 10;
    const colors = assignNodeColors(apps);

    const coreFactories = [
      () => new THREE.OctahedronGeometry(0.26, 0),
      () => new THREE.TetrahedronGeometry(0.3, 0),
      () => new THREE.BoxGeometry(0.34, 0.34, 0.34),
      () => new THREE.IcosahedronGeometry(0.24, 0),
      () => new THREE.SphereGeometry(0.22, 8, 6),
    ];

    apps.forEach((app, index) => {
      const seed = hashString(app.id);
      const rand = mulberry32(seed);
      const isHub = hasHub && app.id === 'void-index';
      const hubIndex = hasHub ? apps.findIndex((a) => a.id === 'void-index') : -1;
      const orbitIndex = hasHub && !isHub ? (index < hubIndex ? index : index - 1) : -1;
      const ringIndex = orbitIndex >= 0 ? (orbitIndex % ringCount) : -1;
      const group = new THREE.Group();

      if (isHub) {
        group.position.set(0, 0.5, 0);
      } else if (ringIndex >= 0) {
        const band = Math.floor(orbitIndex / ringCount);
        const radius = 5.2 + band * 2.8 + ringIndex * 0.55;
        const angle = orbitIndex * 2.39996323 + ringIndex * 0.7;
        group.position.set(
          Math.cos(angle) * radius,
          Math.sin(orbitIndex * 1.7) * 1.7 + (ringIndex - 1) * 0.55,
          Math.sin(angle) * radius,
        );
      } else {
        const angle = index * 2.39996323;
        const distance = apps.length <= 1 ? 0 : 3.2 + Math.sqrt(index + 1) * 1.95;
        group.position.set(
          Math.cos(angle) * distance,
          Math.sin(index * 1.7) * 2.1 + (index % 3) * 0.55 - 0.8,
          Math.sin(angle) * distance,
        );
      }

      const colorHex = colors[index];
      const baseColor = new THREE.Color(colorHex);
      const color = themeColorFor(baseColor, theme);
      const displayHex = `#${color.getHexString()}`;

      const wireGeo = app.id === 'portfolio' ? buildPortfolioGeometry() : buildNodeGeometry(index, seed);
      const wire = new THREE.LineSegments(wireGeo, new THREE.LineBasicMaterial({
        color,
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
        fog: false,
      }));
      group.add(wire);

      const core = new THREE.Mesh(
        coreFactories[seed % coreFactories.length](),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: theme === 'light' ? 0.82 : 0.76,
          blending: themeBlending,
          depthWrite: false,
          fog: false,
        }),
      );
      group.add(core);

      const halos = [];
      const haloCount = isHub ? 2 : (app.featured ? 2 : 1) + (seed % 2);
      for (let h = 0; h < haloCount; h += 1) {
        const baseOpacity = theme === 'light'
          ? (h === 0 ? 0.55 : 0.32)
          : (h === 0 ? 0.34 : 0.16);
        const halo = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(circlePoints(
            isHub ? 1.3 + h * 0.3 : 1.28 + h * 0.34 + rand() * 0.3,
            48,
          )),
          new THREE.LineBasicMaterial({ color, transparent: true, opacity: baseOpacity, depthWrite: false, fog: false }),
        );
        halo.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
        halo.userData.baseOpacity = baseOpacity;
        group.add(halo);
        halos.push(halo);
      }

      const labelText = app.name;
      const keyHint = index < 9 ? `[${index + 1}] ` : '';
      const labelSubtitle = `${keyHint}${compactLabels && !app.featured ? '' : app.url.replace(/^https?:\/\//, '')}`;
      const label = makeLabel(labelText, labelSubtitle, displayHex, theme === 'light');
      label.position.set(0, isHub ? 1.75 : 1.65 + (index % 4) * 0.48, 0);
      if (isHub) label.scale.set(2.5, 0.55, 1);
      group.add(label);

      const hit = new THREE.Mesh(sphereGeo, hitMaterial);
      hit.userData.appId = app.id;
      group.add(hit);
      hitMeshes.push(hit);

      (ringIndex >= 0 ? orbitRings[ringIndex] : root).add(group);
      nodes.set(app.id, {
        app,
        group,
        wire,
        core,
        halos,
        label,
        labelText,
        labelSubtitle,
        baseColor,
        color,
        opacity: 1,
        labelOpacity: 0.78,
        spin: 0.1 + rand() * 0.18,
        spinX: (rand() - 0.5) * 0.14,
        phase: rand() * Math.PI * 2,
        baseScale: isHub ? 2.05 : 0.9 + rand() * 0.22,
        baseY: group.position.y,
        isHub,
        featured: Boolean(app.featured),
        compactLabels,
      });
    });

    buildConnections(apps);
    updateTargets();
  }

  function updateTargets() {
    for (const [id, node] of nodes) {
      const matched = matchedIds.has(id);
      const isActive = id === hoveredId || id === selectedId;
      const highContrast = theme === 'light' || theme === 'dark';
      node.targetOpacity = !matched ? (highContrast ? 0.12 : 0.09) : isActive ? 1 : (highContrast ? 1 : 0.92);
      node.targetLabel = !matched ? (highContrast ? 0.06 : 0.04) : isActive ? 1
        : (highContrast ? (node.compactLabels ? 0.86 : 1) : (node.compactLabels ? (node.featured ? 0.9 : 0.32) : (node.featured ? 0.95 : 0.76)));
      node.targetScale = isActive
        ? node.baseScale * 1.16
        : (matched ? node.baseScale : node.baseScale * 0.78);
    }
  }

  function setFilter(ids) {
    matchedIds = new Set(ids);
    updateTargets();
  }

  function setSelected(id) {
    selectedId = id;
    if (id && nodes.has(id)) {
      const node = nodes.get(id);
      root.updateMatrixWorld(true);
      focusTarget = node.group.getWorldPosition(new THREE.Vector3());
      desired.radius = Math.min(desired.radius, defaultRadius * 0.52);
    } else {
      focusTarget.set(0, 0, 0);
      desired.radius = defaultRadius;
    }
    updateTargets();
  }

  function nodeScreenPos(id) {
    if (!id || !nodes.has(id)) return null;
    root.updateMatrixWorld(true);
    const v = nodes.get(id).group.getWorldPosition(new THREE.Vector3()).project(camera);
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-v.y * 0.5 + 0.5) * window.innerHeight,
    };
  }

  function setHovered(id, clientX, clientY) {
    if (hoveredId === id) return;
    hoveredId = id;
    updateTargets();
    canvas.style.cursor = id ? 'pointer' : 'grab';
    callbacks.onHover?.(id, clientX, clientY, nodeScreenPos(id));
  }

  function setTheme(next) {
    theme = next;
    const isLight = next === 'light';
    themeBlending = isLight ? THREE.NormalBlending : THREE.AdditiveBlending;
    const color = THEME_COLORS[next] || THEME_COLORS.green;
    const bg = THEME_BG[next] ?? THEME_BG.green;
    renderer.setClearColor(bg, 1);
    scene.fog.color.setHex(bg);
    scene.fog.density = isLight ? 0.022 : 0.03;
    hemiLight.color.setHex(isLight ? 0xfffdf2 : 0xcfe8ff);
    hemiLight.groundColor.setHex(isLight ? 0x8e8d7c : bg);
    hemiLight.intensity = isLight ? 0.95 : 0.72;
    voxelKeyLight.color.setHex(isLight ? 0xfffdf0 : 0xfff6e8);
    voxelKeyLight.intensity = isLight ? 1.3 : 1.55;
    voxelRimLight.color.setHex(isLight ? 0x1b4332 : color);
    voxelRimLight.intensity = next === 'dark' ? 0.6 : 0.5;
    hubLight.color.setHex(isLight ? 0x1b4332 : color);
    hubLight.intensity = isLight ? 1.1 : 3.2;
    starMaterial.color.setHex(color);
    starMaterial.opacity = isLight ? 0.3 : 0.42;
    starMaterial.blending = themeBlending;
    starMaterial.needsUpdate = true;
    trailMaterial.uniforms.lightMode.value = isLight ? 1 : 0;

    // Ink blending on paper keeps lines crisp; additive glow only works on dark displays.
    for (const node of nodes.values()) {
      const col = themeColorFor(node.baseColor, next);
      const hex = `#${col.getHexString()}`;
      node.color.copy(col);
      const mats = [node.wire.material, node.core.material, ...node.halos.map((h) => h.material)];
      for (const mat of mats) {
        mat.color.copy(col);
        mat.blending = themeBlending;
        mat.needsUpdate = true;
      }
      if (isLight) {
        node.core.material.opacity = 0.78;
        node.halos.forEach((halo, i) => { halo.userData.baseOpacity = i === 0 ? 0.55 : 0.32; });
      } else {
        node.core.material.opacity = 0.55;
        node.halos.forEach((halo, i) => { halo.userData.baseOpacity = i === 0 ? 0.34 : 0.16; });
      }

      const oldLabel = node.label;
      const nextLabel = makeLabel(node.labelText, node.labelSubtitle, hex, isLight);
      nextLabel.position.copy(oldLabel.position);
      nextLabel.scale.copy(oldLabel.scale);
      node.group.remove(oldLabel);
      oldLabel.material.map.dispose();
      oldLabel.material.dispose();
      node.group.add(nextLabel);
      node.label = nextLabel;
    }
    for (const conn of connections) {
      const col = nodes.get(conn.a).color.clone().lerp(nodes.get(conn.b).color, 0.5);
      col.lerp(new THREE.Color(isLight ? 0x16241c : 0xffffff), isLight ? 0.08 : 0.18);
      conn.line.material.color.copy(col);
      conn.line.material.blending = themeBlending;
      conn.line.material.needsUpdate = true;
      conn.baseOpacity = isLight
        ? (conn.isPrimary ? 0.68 : 0.48)
        : (conn.isPrimary ? 0.46 : 0.3);
    }
    for (const pulse of pulses) {
      pulse.mesh.material.color.copy(nodes.get(pulse.a).color).lerp(nodes.get(pulse.b).color, 0.5);
      pulse.mesh.material.blending = themeBlending;
      pulse.mesh.material.needsUpdate = true;
    }
    updateTargets();
  }

  function triggerPulse() {
    const mat = new THREE.LineBasicMaterial({
      color: THEME_COLORS[theme],
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      blending: themeBlending,
    });
    const ring = new THREE.Line(new THREE.BufferGeometry().setFromPoints(circlePoints(1, 72)), mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = VOXEL_BASE_Y + 0.12;
    ring.frustumCulled = false;
    scene.add(ring);
    pulseWaves.push({ ring, t: 0 });
    floorPulses.push(0);
  }

  window.addEventListener('pointermove', (event) => {
    pointerNorm.x = (event.clientX / window.innerWidth) * 2 - 1;
    pointerNorm.y = (event.clientY / window.innerHeight) * 2 - 1;
  });

  function raycast(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(hitMeshes, false);
    return hits.length ? hits[0].object.userData.appId : null;
  }

  canvas.addEventListener('pointerdown', (event) => {
    dragging = true;
    pointerMoved = false;
    lastX = downX = event.clientX;
    lastY = downY = event.clientY;
    velocityTheta = velocityPhi = 0;
    canvas.setPointerCapture?.(event.pointerId);
  });

  canvas.addEventListener('pointermove', (event) => {
    if (dragging) {
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;
      if (Math.hypot(event.clientX - downX, event.clientY - downY) > 5) pointerMoved = true;
      desired.theta -= dx * 0.005;
      desired.phi = Math.max(0.22, Math.min(1.48, desired.phi - dy * 0.005));
      velocityTheta = -dx * 0.0015;
      velocityPhi = -dy * 0.001;
      if (hoveredId) setHovered(null);
    } else {
      setHovered(raycast(event.clientX, event.clientY), event.clientX, event.clientY);
    }
  });

  canvas.addEventListener('pointerup', (event) => {
    if (!dragging) return;
    dragging = false;
    canvas.releasePointerCapture?.(event.pointerId);
    if (!pointerMoved) {
      const id = raycast(event.clientX, event.clientY);
      if (id) callbacks.onSelect?.(id);
      else callbacks.onBackgroundClick?.();
    }
  });

  canvas.addEventListener('dblclick', (event) => {
    const id = raycast(event.clientX, event.clientY);
    if (id) callbacks.onLaunch?.(id);
  });

  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    desired.radius = Math.max(7, Math.min(72, desired.radius + event.deltaY * 0.022));
  }, { passive: false });

  canvas.addEventListener('pointerleave', () => {
    if (!dragging) setHovered(null);
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    sizePostTargets();
  });

  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  function nodeRootPos(node, out) {
    node.group.getWorldPosition(out);
    return root.worldToLocal(out);
  }

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;

    if (!dragging && !reducedMotion) {
      desired.theta += velocityTheta;
      desired.phi = Math.max(0.22, Math.min(1.48, desired.phi + velocityPhi));
      velocityTheta *= 0.94;
      velocityPhi *= 0.94;
    }

    const damp = 1 - Math.exp(-dt * 6);
    spherical.theta += (desired.theta - spherical.theta) * damp;
    spherical.phi += (desired.phi - spherical.phi) * damp;
    spherical.radius += (desired.radius - spherical.radius) * damp;
    cameraTarget.lerp(focusTarget, damp);

    camera.position.set(
      cameraTarget.x + spherical.radius * Math.sin(spherical.phi) * Math.sin(spherical.theta) + pointerNorm.x * 1.1,
      cameraTarget.y + spherical.radius * Math.cos(spherical.phi) + pointerNorm.y * 0.75,
      cameraTarget.z + spherical.radius * Math.sin(spherical.phi) * Math.cos(spherical.theta),
    );
    camera.lookAt(cameraTarget);

    if (!reducedMotion) {
      root.rotation.y += dt * (hasHub ? 0.008 : 0.028);
      stars.rotation.y -= dt * 0.006;
      for (const ring of orbitRings) ring.rotation.y += dt * ring.userData.speed;
    }
    // Snap the hex field to lattice-aligned camera coordinates so it never ends.
    voxelFloor.position.x = Math.round(camera.position.x / HEX_DX) * HEX_DX;
    voxelFloor.position.z = Math.round(camera.position.z / (HEX_DZ * 2)) * HEX_DZ * 2;
    updateVoxelFloor(reducedMotion ? 0 : elapsed, reducedMotion ? 0 : dt);
    root.updateMatrixWorld(true);
    if (hoveredId) callbacks.onReticleMove?.(hoveredId, nodeScreenPos(hoveredId));

    for (const [id, node] of nodes) {
      const lerp = 1 - Math.exp(-dt * 7);
      node.opacity += ((node.targetOpacity ?? 1) - node.opacity) * lerp;
      node.labelOpacity += ((node.targetLabel ?? 0.6) - node.labelOpacity) * lerp;
      const scale = node.opacity > 0.02
        ? ((node.targetScale ?? 1) + (node.featured && !reducedMotion ? Math.sin(elapsed * 1.6 + node.phase) * 0.045 : 0))
        : 0.75;
      node.group.scale.setScalar(scale);
      if (!node.isHub && !reducedMotion) {
        node.group.position.y = node.baseY + Math.sin(elapsed * 0.8 + node.phase) * 0.14;
      }
      node.wire.material.opacity = node.opacity;
      node.core.material.opacity = node.opacity * 0.55;
      node.label.material.opacity = node.labelOpacity;
      node.halos.forEach((halo, i) => {
        halo.material.opacity = node.opacity * halo.userData.baseOpacity;
        if (!reducedMotion) halo.rotation.z -= dt * node.spin * (i % 2 ? -0.55 : 0.6);
      });
      if (!reducedMotion) {
        node.wire.rotation.y += dt * node.spin;
        node.wire.rotation.x += dt * node.spinX;
        node.core.rotation.y -= dt * node.spin * 0.8;
      }
    }

    for (const conn of connections) {
      const na = nodes.get(conn.a);
      const nb = nodes.get(conn.b);
      if (!na || !nb) continue;
      const strength = Math.min(na.opacity, nb.opacity);
      const active = conn.a === hoveredId || conn.b === hoveredId
        || conn.a === selectedId || conn.b === selectedId;
      conn.line.material.opacity = (active ? (theme === 'light' ? 0.95 : 0.85) : conn.baseOpacity) * strength;
      if (hasHub) {
        const pa = nodeRootPos(na, tmpA);
        const pb = nodeRootPos(nb, tmpB);
        const attr = conn.line.geometry.attributes.position;
        attr.setXYZ(0, pa.x, pa.y, pa.z);
        attr.setXYZ(1, pb.x, pb.y, pb.z);
        attr.needsUpdate = true;
      }
    }
    if (!reducedMotion) {
      for (const pulse of pulses) {
        const na = nodes.get(pulse.a);
        const nb = nodes.get(pulse.b);
        if (!na || !nb) continue;
        pulse.t = (pulse.t + dt * pulse.speed) % 1;
        const pa = hasHub ? nodeRootPos(na, tmpA) : na.group.position;
        const pb = hasHub ? nodeRootPos(nb, tmpB) : nb.group.position;
        pulse.mesh.position.lerpVectors(pa, pb, pulse.t);
        pulse.mesh.material.opacity = 0.9 * Math.min(na.opacity, nb.opacity);
      }
    }

    if (postEnabled) {
      renderer.setRenderTarget(rtScene);
      renderer.clear();
      renderer.render(scene, camera);

      trailMaterial.uniforms.tCurrent.value = rtScene.texture;
      trailMaterial.uniforms.tPrev.value = rtFeedbackA.texture;
      postQuad.material = trailMaterial;
      renderer.setRenderTarget(rtFeedbackB);
      renderer.render(postScene, postCamera);

      displayMaterial.uniforms.tDiffuse.value = rtFeedbackB.texture;
      postQuad.material = displayMaterial;
      renderer.setRenderTarget(null);
      renderer.render(postScene, postCamera);

      const swap = rtFeedbackA;
      rtFeedbackA = rtFeedbackB;
      rtFeedbackB = swap;
    } else {
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    }
  }

  animate();

  return {
    setApps,
    setFilter,
    setSelected,
    setTheme,
    triggerPulse,
    setAvailableWidth(fraction) {
      widthScale = Math.max(0.68, Math.min(1, 1 - 0.3 * (fraction - 0.42) / 0.54));
      updateDefaultRadius();
    },
    resetCamera() {
      desired.theta = 0.35;
      desired.phi = 1.0;
      desired.radius = defaultRadius;
      focusTarget.set(0, 0, 0);
      velocityTheta = velocityPhi = 0;
    },
  };
}
