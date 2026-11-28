import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const TAU = Math.PI * 2;

function randomGenerator(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function surfaceTexture(base, flecks, seed, count = 2600) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const context = canvas.getContext('2d');
  const random = randomGenerator(seed);
  context.fillStyle = base;
  context.fillRect(0, 0, 256, 256);
  for (let index = 0; index < count; index += 1) {
    const color = flecks[Math.floor(random() * flecks.length)];
    const alpha = 0.08 + random() * 0.24;
    const radius = 0.3 + random() * 2.1;
    context.globalAlpha = alpha;
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(random() * 256, random() * 256, radius, radius * (0.5 + random()), random() * TAU, 0, TAU);
    context.fill();
  }
  context.globalAlpha = 1;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

function makeInstances(geometry, material, transforms, parent) {
  const mesh = new THREE.InstancedMesh(geometry, material, transforms.length);
  const dummy = new THREE.Object3D();
  transforms.forEach((transform, index) => {
    dummy.position.set(...transform.position);
    dummy.rotation.set(...(transform.rotation ?? [0, 0, 0]));
    dummy.scale.set(...(transform.scale ?? [1, 1, 1]));
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function polar(radius, angle) {
  return [Math.cos(angle) * radius, Math.sin(angle) * radius];
}

function organicGeometry(geometry, amount, seed, torus = false) {
  const positions = geometry.attributes.position;
  for (let index = 0; index < positions.count; index += 1) {
    const x = positions.getX(index);
    const y = positions.getY(index);
    const z = positions.getZ(index);
    const radius = Math.hypot(x, torus ? y : z);
    if (radius < 0.001) continue;
    const angle = Math.atan2(torus ? y : z, x);
    const ripple = Math.sin(angle * 5 + seed) + Math.sin(angle * 11 - seed * 0.7) * 0.42 + Math.sin(angle * 19 + seed * 1.3) * 0.18;
    const factor = 1 + ripple * amount;
    positions.setXYZ(index, x * factor, torus ? y * factor : y, torus ? z + Math.sin(angle * 13 + seed) * amount * 0.35 : z * factor);
  }
  positions.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

function makePizza() {
  const random = randomGenerator(4107);
  const group = new THREE.Group();
  const textures = {
    dough: surfaceTexture('#d3984f', ['#8f4f25', '#efc47e', '#a8652e'], 11),
    sauce: surfaceTexture('#98291e', ['#cf5338', '#621912', '#dd7047'], 23, 1800),
    cheese: surfaceTexture('#e7bd62', ['#f9e4a0', '#ae712a', '#ce9135'], 37, 3200),
    pepperoni: surfaceTexture('#a93427', ['#e47b5b', '#f0a07b', '#6d1d19'], 41, 1700),
    mushroom: surfaceTexture('#e8d9bb', ['#b89b74', '#fff0d4', '#cbb28c'], 53, 1400),
  };
  const materials = {
    dough: new THREE.MeshStandardMaterial({ map: textures.dough, bumpMap: textures.dough, bumpScale: 0.035, roughness: 0.82 }),
    crust: new THREE.MeshStandardMaterial({ map: textures.dough, bumpMap: textures.dough, bumpScale: 0.045, roughness: 0.76 }),
    stuffed: new THREE.MeshStandardMaterial({ color: '#f2c96f', map: textures.cheese, bumpMap: textures.cheese, bumpScale: 0.025, roughness: 0.62 }),
    sauce: new THREE.MeshStandardMaterial({ map: textures.sauce, bumpMap: textures.sauce, bumpScale: 0.018, roughness: 0.54 }),
    cheese: new THREE.MeshStandardMaterial({ color: '#ffffff', map: textures.cheese, bumpMap: textures.cheese, bumpScale: 0.025, roughness: 0.43 }),
    cheddar: new THREE.MeshStandardMaterial({ color: '#e8a33b', map: textures.cheese, roughness: 0.5 }),
    pepperoni: new THREE.MeshStandardMaterial({ map: textures.pepperoni, bumpMap: textures.pepperoni, bumpScale: 0.02, roughness: 0.6 }),
    pepperoniFat: new THREE.MeshStandardMaterial({ color: '#f1a47e', roughness: 0.58 }),
    mushroom: new THREE.MeshStandardMaterial({ map: textures.mushroom, bumpMap: textures.mushroom, bumpScale: 0.015, roughness: 0.72, side: THREE.DoubleSide }),
    mushroomStem: new THREE.MeshStandardMaterial({ color: '#dfcba8', roughness: 0.78 }),
    pepper: new THREE.MeshStandardMaterial({ color: '#4f873d', roughness: 0.38 }),
    olive: new THREE.MeshStandardMaterial({ color: '#302720', roughness: 0.34 }),
    corn: new THREE.MeshStandardMaterial({ color: '#ffd45b', roughness: 0.4 }),
    jalapeno: new THREE.MeshStandardMaterial({ color: '#659944', roughness: 0.36 }),
    seed: new THREE.MeshStandardMaterial({ color: '#eee4ad', roughness: 0.55 }),
    herb: new THREE.MeshStandardMaterial({ color: '#59733b', roughness: 0.8 }),
    brown: new THREE.MeshStandardMaterial({ color: '#a35e2d', roughness: 0.9 }),
  };

  const body = new THREE.Mesh(organicGeometry(new THREE.CylinderGeometry(2.18, 2.22, 0.22, 128, 2), 0.012, 3), materials.dough);
  body.position.y = 0.11;
  body.castShadow = body.receiveShadow = true;
  group.add(body);

  const crusts = {
    classic: new THREE.Mesh(organicGeometry(new THREE.TorusGeometry(2.07, 0.205, 24, 128), 0.014, 5, true), materials.crust),
    thin: new THREE.Mesh(organicGeometry(new THREE.TorusGeometry(2.11, 0.105, 18, 128), 0.012, 7, true), materials.crust),
    stuffed: new THREE.Mesh(organicGeometry(new THREE.TorusGeometry(2.02, 0.245, 24, 128), 0.014, 9, true), materials.stuffed),
  };
  for (const [id, crust] of Object.entries(crusts)) {
    crust.rotation.x = Math.PI / 2;
    crust.position.y = id === 'thin' ? 0.125 : id === 'stuffed' ? 0.225 : 0.205;
    crust.scale.y = id === 'thin' ? 0.82 : 1;
    crust.castShadow = crust.receiveShadow = true;
    group.add(crust);
  }

  const browning = new THREE.Group();
  const crustSpots = Array.from({ length: 54 }, () => {
    const angle = random() * TAU;
    const [x, z] = polar(2.05 + random() * 0.12, angle);
    return { position: [x, 0.35 + random() * 0.035, z], rotation: [0, random() * TAU, 0], scale: [0.025 + random() * 0.055, 0.009, 0.014 + random() * 0.028] };
  });
  makeInstances(new THREE.SphereGeometry(1, 8, 5), materials.brown, crustSpots, browning);
  group.add(browning);

  const contents = new THREE.Group();
  contents.position.y = 0.235;
  group.add(contents);

  const sauce = new THREE.Mesh(organicGeometry(new THREE.CylinderGeometry(1.86, 1.86, 0.035, 128), 0.02, 12), materials.sauce);
  sauce.receiveShadow = true;
  contents.add(sauce);

  const cheese = new THREE.Group();
  const cheeseLayer = new THREE.Mesh(organicGeometry(new THREE.CylinderGeometry(1.81, 1.84, 0.07, 128, 2), 0.028, 17), materials.cheese);
  cheeseLayer.position.y = 0.055;
  cheeseLayer.castShadow = cheeseLayer.receiveShadow = true;
  cheese.add(cheeseLayer);
  const cheeseBlobs = Array.from({ length: 42 }, () => {
    const angle = random() * TAU;
    const radius = Math.sqrt(random()) * 1.7;
    const [x, z] = polar(radius, angle);
    return { position: [x, 0.096 + random() * 0.008, z], rotation: [0, random() * TAU, 0], scale: [0.06 + random() * 0.11, 0.008 + random() * 0.009, 0.06 + random() * 0.1] };
  });
  makeInstances(new THREE.SphereGeometry(1, 12, 7), materials.cheese, cheeseBlobs, cheese);
  const bakedSpots = Array.from({ length: 22 }, () => {
    const [x, z] = polar(Math.sqrt(random()) * 1.6, random() * TAU);
    return { position: [x, 0.111, z], rotation: [0, random() * TAU, 0], scale: [0.018 + random() * 0.028, 0.004, 0.014 + random() * 0.024] };
  });
  makeInstances(new THREE.SphereGeometry(1, 8, 5), materials.brown, bakedSpots, cheese);
  const cheddarPatches = Array.from({ length: 18 }, () => {
    const angle = random() * TAU;
    const [x, z] = polar(Math.sqrt(random()) * 1.55, angle);
    return { position: [x, 0.112, z], rotation: [0, random() * TAU, 0], scale: [0.09 + random() * 0.12, 0.009, 0.06 + random() * 0.09] };
  });
  const cheddar = makeInstances(new THREE.SphereGeometry(1, 10, 6), materials.cheddar, cheddarPatches, cheese);
  contents.add(cheese);

  const toppingGroups = {};

  const pepperoniPositions = [[-0.74, -0.62], [0.42, -0.92], [1.12, -0.12], [0.62, 0.66], [-0.2, 1.13], [-1.08, 0.38], [-0.35, -0.05], [0.94, 1.02]];
  const pepperoni = new THREE.Group();
  makeInstances(
    new THREE.CylinderGeometry(0.225, 0.23, 0.065, 24),
    materials.pepperoni,
    pepperoniPositions.map(([x, z], index) => ({ position: [x, 0.145, z], rotation: [0, index * 0.73, 0], scale: [0.94 + random() * 0.12, 1, 0.94 + random() * 0.12] })),
    pepperoni,
  );
  const fatSpots = pepperoniPositions.flatMap(([x, z]) => Array.from({ length: 4 }, () => {
    const angle = random() * TAU;
    const radius = Math.sqrt(random()) * 0.16;
    return { position: [x + Math.cos(angle) * radius, 0.181, z + Math.sin(angle) * radius], scale: [0.012 + random() * 0.012, 0.004, 0.012 + random() * 0.012] };
  }));
  makeInstances(new THREE.SphereGeometry(1, 7, 5), materials.pepperoniFat, fatSpots, pepperoni);
  toppingGroups.pepperoni = pepperoni;
  contents.add(pepperoni);

  const mushroom = new THREE.Group();
  const capGeometry = new THREE.SphereGeometry(1, 18, 9, 0, TAU, 0, Math.PI / 2);
  const stemGeometry = new THREE.CylinderGeometry(0.045, 0.065, 0.18, 10);
  const mushroomPositions = [[-1.12, -0.72], [0.03, -0.5], [1.15, 0.56], [-0.62, 0.88], [0.25, 0.37], [-0.12, -1.28], [1.28, -0.62]];
  mushroomPositions.forEach(([x, z], index) => {
    const slice = new THREE.Group();
    const cap = new THREE.Mesh(capGeometry, materials.mushroom);
    cap.scale.set(0.2, 0.105, 0.165);
    cap.position.y = 0.105;
    cap.rotation.y = index * 0.9;
    cap.castShadow = true;
    const stem = new THREE.Mesh(stemGeometry, materials.mushroomStem);
    stem.position.set(0, 0.035, 0);
    stem.rotation.z = (random() - 0.5) * 0.35;
    stem.castShadow = true;
    slice.add(cap, stem);
    slice.position.set(x, 0.125, z);
    slice.rotation.y = random() * TAU;
    mushroom.add(slice);
  });
  toppingGroups.mushroom = mushroom;
  contents.add(mushroom);

  const pepperPositions = [[-1.2, 0.02], [-0.52, -1.04], [0.58, -0.28], [1.25, 0.14], [0.2, 1.2], [-0.92, 1.02]];
  toppingGroups.pepper = new THREE.Group();
  makeInstances(new THREE.TorusGeometry(0.155, 0.038, 8, 24), materials.pepper, pepperPositions.map(([x, z], index) => ({ position: [x, 0.165, z], rotation: [Math.PI / 2, 0, index * 0.7], scale: [1, 0.88 + random() * 0.2, 1] })), toppingGroups.pepper);
  contents.add(toppingGroups.pepper);

  const olivePositions = [[-0.95, -0.22], [-0.42, 0.52], [0.44, -1.18], [0.95, -0.55], [1.32, 0.78], [0.05, 0.9], [-1.28, 0.83], [0.62, 0.08], [-0.05, -0.78]];
  toppingGroups.olive = new THREE.Group();
  makeInstances(new THREE.TorusGeometry(0.105, 0.047, 9, 20), materials.olive, olivePositions.map(([x, z], index) => ({ position: [x, 0.16, z], rotation: [Math.PI / 2 + (random() - 0.5) * 0.2, index * 0.4, 0], scale: [1, 1, 0.9] })), toppingGroups.olive);
  contents.add(toppingGroups.olive);

  const cornTransforms = Array.from({ length: 38 }, () => {
    const [x, z] = polar(Math.sqrt(random()) * 1.58, random() * TAU);
    return { position: [x, 0.17, z], rotation: [0, random() * TAU, (random() - 0.5) * 0.35], scale: [0.045, 0.026, 0.082] };
  });
  toppingGroups.corn = new THREE.Group();
  makeInstances(new THREE.SphereGeometry(1, 9, 6), materials.corn, cornTransforms, toppingGroups.corn);
  contents.add(toppingGroups.corn);

  const jalapenoPositions = [[-1.08, -1.02], [-0.2, -0.34], [0.88, -0.95], [1.18, 0.42], [-0.76, 0.48], [0.28, 1.12]];
  toppingGroups.jalapeno = new THREE.Group();
  makeInstances(new THREE.TorusGeometry(0.17, 0.043, 8, 24), materials.jalapeno, jalapenoPositions.map(([x, z], index) => ({ position: [x, 0.17, z], rotation: [Math.PI / 2, 0, index * 0.56], scale: [1, 0.92, 1] })), toppingGroups.jalapeno);
  const seeds = jalapenoPositions.flatMap(([x, z]) => [-0.07, 0, 0.07].map((offset) => ({ position: [x + offset, 0.198, z + 0.02], scale: [0.016, 0.008, 0.027] })));
  makeInstances(new THREE.SphereGeometry(1, 7, 5), materials.seed, seeds, toppingGroups.jalapeno);
  contents.add(toppingGroups.jalapeno);

  const herbs = Array.from({ length: 34 }, () => {
    const [x, z] = polar(Math.sqrt(random()) * 1.65, random() * TAU);
    return { position: [x, 0.18, z], rotation: [0, random() * TAU, 0], scale: [0.012 + random() * 0.012, 0.004, 0.025 + random() * 0.02] };
  });
  makeInstances(new THREE.SphereGeometry(1, 6, 4), materials.herb, herbs, contents);

  return { group, body, crusts, browning, contents, sauce, cheese, cheddar, toppingGroups, materials, textures };
}

function makePlate() {
  const group = new THREE.Group();
  const ceramic = new THREE.MeshStandardMaterial({ color: '#efe4d0', roughness: 0.28, metalness: 0.02 });
  const profile = [[0, -0.02], [2.65, -0.02], [2.92, 0.015], [3.12, 0.09], [3.18, 0.15], [3.14, 0.19], [3.03, 0.17], [2.82, 0.1], [2.58, 0.08], [0, 0.08]].map(([x, y]) => new THREE.Vector2(x, y));
  const plate = new THREE.Mesh(new THREE.LatheGeometry(profile, 128), ceramic);
  plate.receiveShadow = true;
  plate.castShadow = true;
  group.add(plate);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(3.02, 0.025, 8, 128), new THREE.MeshStandardMaterial({ color: '#c9b18d', roughness: 0.38, metalness: 0.28 }));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.17;
  group.add(rim);

  const random = randomGenerator(97);
  const flourMaterial = new THREE.MeshStandardMaterial({ color: '#fff7e8', roughness: 0.95, transparent: true, opacity: 0.72 });
  const flour = Array.from({ length: 48 }, () => {
    const [x, z] = polar(2.35 + random() * 0.4, random() * TAU);
    return { position: [x, 0.095, z], rotation: [0, random() * TAU, 0], scale: [0.012 + random() * 0.025, 0.004, 0.012 + random() * 0.022] };
  });
  makeInstances(new THREE.SphereGeometry(1, 6, 4), flourMaterial, flour, group);
  group.position.y = -0.14;
  return group;
}

function makeContactShadow() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(128, 128, 18, 128, 128, 126);
  gradient.addColorStop(0, 'rgba(0,0,0,.58)');
  gradient.addColorStop(0.48, 'rgba(0,0,0,.26)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 8.2), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -0.245;
  return mesh;
}

function validSelection(value = {}) {
  return {
    size: ['small', 'medium', 'large'].includes(value.size) ? value.size : 'medium',
    dough: ['classic', 'thin', 'stuffed'].includes(value.dough) ? value.dough : 'classic',
    sauce: ['tomato', 'white', 'pesto'].includes(value.sauce) ? value.sauce : 'tomato',
    cheese: ['mozzarella', 'blend', 'none'].includes(value.cheese) ? value.cheese : 'mozzarella',
    toppings: Array.isArray(value.toppings) ? value.toppings.filter((id) => ['pepperoni', 'mushroom', 'pepper', 'olive', 'corn', 'jalapeno'].includes(id)) : [],
    quantity: 1,
  };
}

export function mountPizzaScene({ container, canvas, selection = {}, reducedMotion = false, onError } = {}) {
  if (!container || !canvas) throw new Error('Pizza scene needs a container and canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(33, 1, 0.1, 60);
  camera.position.set(4.7, 7.7, 8.1);
  camera.lookAt(0, 0.25, 0);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.045);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.58;
  room.dispose();
  pmrem.dispose();

  const hemisphere = new THREE.HemisphereLight('#ffe6bd', '#261712', 1.15);
  scene.add(hemisphere);
  const key = new THREE.DirectionalLight('#ffd2a0', 3.25);
  key.position.set(-3.5, 8, 4.5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = key.shadow.camera.bottom = -5;
  key.shadow.camera.right = key.shadow.camera.top = 5;
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 20;
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = 0.025;
  scene.add(key);
  const fill = new THREE.DirectionalLight('#fff0d5', 1.15);
  fill.position.set(5, 4, -4);
  scene.add(fill);
  const rim = new THREE.SpotLight('#ff8c59', 38, 22, 0.55, 0.85, 1.4);
  rim.position.set(-5, 6, -5);
  rim.target.position.set(0, 0, 0);
  scene.add(rim, rim.target);

  const assembly = new THREE.Group();
  assembly.rotation.y = -0.42;
  scene.add(assembly);
  assembly.add(makePlate());
  const pizza = makePizza();
  assembly.add(pizza.group);
  scene.add(makeContactShadow());

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ color: '#120a06', opacity: 0.2 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.25;
  floor.receiveShadow = true;
  scene.add(floor);

  const sauceColors = { tomato: '#ffffff', white: '#fff0ce', pesto: '#7f9d55' };
  const sizeScales = { small: 0.82, medium: 1, large: 1.09 };
  let current = validSelection(selection);
  let targetRotation = assembly.rotation.y;
  let targetScale = sizeScales[current.size];
  let visible = true;
  let paused = false;
  let disposed = false;
  let frameId = 0;
  let needsRender = true;
  let dragging = false;
  let pointerId = null;
  let lastPointerX = 0;
  let settleUntil = 0;

  function canRender() {
    return !disposed && !paused && visible && !document.hidden;
  }

  function stopFrame() {
    if (frameId) cancelAnimationFrame(frameId);
    frameId = 0;
  }

  function invalidate() {
    needsRender = true;
    if (!frameId && canRender()) frameId = requestAnimationFrame(draw);
  }

  function draw(now = performance.now()) {
    frameId = 0;
    if (!canRender()) return;
    const rotationDelta = targetRotation - assembly.rotation.y;
    if (Math.abs(rotationDelta) > 0.0004) {
      assembly.rotation.y += reducedMotion ? rotationDelta : rotationDelta * 0.2;
      needsRender = true;
    }
    const scaleDelta = targetScale - pizza.group.scale.x;
    if (Math.abs(scaleDelta) > 0.0004) {
      const next = reducedMotion ? targetScale : pizza.group.scale.x + scaleDelta * 0.2;
      pizza.group.scale.setScalar(next);
      needsRender = true;
    }
    renderer.render(scene, camera);
    if (needsRender || dragging || now < settleUntil) invalidate();
    else needsRender = false;
  }

  function resize() {
    const width = Math.max(1, Math.round(container.clientWidth || canvas.clientWidth || 640));
    const height = Math.max(1, Math.round(container.clientHeight || canvas.clientHeight || 640));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    invalidate();
  }

  function update(nextSelection = {}) {
    current = validSelection(nextSelection);
    const doughScale = current.dough === 'thin' ? 0.56 : current.dough === 'stuffed' ? 1.18 : 1;
    pizza.body.scale.y = doughScale;
    pizza.body.position.y = 0.11 * doughScale;
    for (const [id, crust] of Object.entries(pizza.crusts)) crust.visible = id === current.dough;
    pizza.browning.visible = current.dough !== 'stuffed';
    pizza.browning.position.y = (doughScale - 1) * 0.2;
    pizza.contents.position.y = 0.235 * doughScale;
    pizza.sauce.material.color.set(sauceColors[current.sauce]);
    pizza.cheese.visible = current.cheese !== 'none';
    pizza.cheddar.visible = current.cheese === 'blend';
    pizza.materials.cheese.color.set(current.cheese === 'blend' ? '#ffd27a' : '#ffffff');
    for (const [id, group] of Object.entries(pizza.toppingGroups)) group.visible = current.toppings.includes(id);
    targetScale = sizeScales[current.size];
    settleUntil = performance.now() + 260;
    invalidate();
    return current;
  }

  function pointerDown(event) {
    if (event.button !== 0 || pointerId !== null) return;
    pointerId = event.pointerId;
    lastPointerX = event.clientX;
    dragging = true;
    canvas.classList.add('is-dragging');
    canvas.setPointerCapture?.(event.pointerId);
    invalidate();
  }

  function pointerMove(event) {
    if (!dragging || event.pointerId !== pointerId) return;
    const delta = event.clientX - lastPointerX;
    lastPointerX = event.clientX;
    targetRotation += delta * 0.009;
    settleUntil = performance.now() + 180;
    invalidate();
  }

  function pointerUp(event) {
    if (event.pointerId !== pointerId) return;
    dragging = false;
    pointerId = null;
    canvas.classList.remove('is-dragging');
    if (canvas.hasPointerCapture?.(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    settleUntil = performance.now() + 180;
    invalidate();
  }

  function contextLost(event) {
    event.preventDefault();
    stopFrame();
    onError?.();
  }

  function visibilityChanged() {
    if (document.hidden) stopFrame();
    else invalidate();
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  const intersectionObserver = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) invalidate();
    else stopFrame();
  }, { rootMargin: '120px' });
  intersectionObserver.observe(container);
  canvas.addEventListener('pointerdown', pointerDown);
  canvas.addEventListener('pointermove', pointerMove);
  canvas.addEventListener('pointerup', pointerUp);
  canvas.addEventListener('pointercancel', pointerUp);
  canvas.addEventListener('webglcontextlost', contextLost);
  document.addEventListener('visibilitychange', visibilityChanged);

  update(current);
  resize();

  return {
    update,
    setPaused(value) {
      paused = Boolean(value);
      if (paused) stopFrame();
      else invalidate();
    },
    renderPoster(size = 1024) {
      const previousRatio = renderer.getPixelRatio();
      renderer.setPixelRatio(1);
      renderer.setSize(size, size, false);
      camera.aspect = 1;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
      const dataUrl = canvas.toDataURL('image/webp', 0.94);
      renderer.setPixelRatio(previousRatio);
      resize();
      return dataUrl;
    },
    dispose() {
      disposed = true;
      stopFrame();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      canvas.removeEventListener('pointerdown', pointerDown);
      canvas.removeEventListener('pointermove', pointerMove);
      canvas.removeEventListener('pointerup', pointerUp);
      canvas.removeEventListener('pointercancel', pointerUp);
      canvas.removeEventListener('webglcontextlost', contextLost);
      document.removeEventListener('visibilitychange', visibilityChanged);
      const geometries = new Set();
      const materials = new Set();
      const textures = new Set();
      scene.traverse((object) => {
        if (object.geometry) geometries.add(object.geometry);
        if (object.material) {
          const list = Array.isArray(object.material) ? object.material : [object.material];
          for (const material of list) {
            materials.add(material);
            for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
          }
        }
      });
      textures.add(environment.texture);
      textures.forEach((texture) => texture.dispose());
      geometries.forEach((geometry) => geometry.dispose());
      materials.forEach((material) => material.dispose());
      renderer.dispose();
    },
  };
}
