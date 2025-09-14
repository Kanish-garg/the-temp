/**
 * Globe markers, Three.js scene, WebSocket client, flight arcs and animated planes.
 * Accessibility features: markers are real HTML buttons (focusable, keyboard operable).
 *
 * Exports: none (module file loaded in index.html)
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/js/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/js/loaders/GLTFLoader.js';
import { gsap } from 'gsap';

// Globals & constants
const CONTAINER_ID = 'globe-container';
const INFO_PANEL_ID = 'info-panel';
const LOADING_ID = 'loading-overlay';
const WS_URL = 'ws://localhost:8080'; // WebSocket server

// City list for markers (major destinations)
const CITIES = [
  { code: 'NYC', name: 'New York', lat: 40.7128, lon: -74.0060, desc: 'The city that never sleeps.' },
  { code: 'LON', name: 'London', lat: 51.5074, lon: -0.1278, desc: 'Historic landmarks and museums.' },
  { code: 'TYO', name: 'Tokyo', lat: 35.6895, lon: 139.6917, desc: 'A blend of tradition and tech.' },
  { code: 'SYD', name: 'Sydney', lat: -33.8688, lon: 151.2093, desc: 'Iconic harbour city.' },
  { code: 'PAR', name: 'Paris', lat: 48.8566, lon: 2.3522, desc: 'City of lights and romance.' },
  { code: 'DXB', name: 'Dubai', lat: 25.2048, lon: 55.2708, desc: 'Modern architecture and desert adventures.' },
  { code: 'SFO', name: 'San Francisco', lat: 37.7749, lon: -122.4194, desc: 'Coastal tech hub with scenic views.' },
  { code: 'BER', name: 'Berlin', lat: 52.52, lon: 13.4050, desc: 'A cultural and creative capital.' }
];

let scene, camera, renderer, controls;
let globeMesh, cloudMesh;
const planeObjects = {};
const flightArcs = {};
const domMarkers = {}; // DOM elements keyed by code
let ws;
let liveFeedEnabled = true;

const container = document.getElementById(CONTAINER_ID);
const infoPanel = document.getElementById(INFO_PANEL_ID);
const loadingOverlay = document.getElementById(LOADING_ID);

// Setup renderer + scene
function initThree() {
  scene = new THREE.Scene();

  const width = container.clientWidth;
  const height = container.clientHeight;

  camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
  camera.position.set(0, 0, 6);

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.appendChild(renderer.domElement);

  // Controls
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.minDistance = 3;
  controls.maxDistance = 12;
  controls.rotateSpeed = 0.6;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.25;

  // Lighting
  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.8);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xffffff, 0.6);
  dir.position.set(5, 3, 5);
  scene.add(dir);

  // Add ambient subtle glow
  const ambient = new THREE.AmbientLight(0xFFFFFF, 0.14);
  scene.add(ambient);

  // Create globe with texture
  const R = 2.02;
  const geometry = new THREE.SphereGeometry(R, 64, 64);

  // Use public domain earth textures (approx)
  const loader = new THREE.TextureLoader();
  const earthTex = loader.load('https://raw.githubusercontent.com/creotiv/earth-map/master/earthmap4k.jpg');
  const earthMat = new THREE.MeshPhongMaterial({
    map: earthTex,
    specular: new THREE.Color(0x222222),
    shininess: 5
  });
  globeMesh = new THREE.Mesh(geometry, earthMat);
  globeMesh.rotation.y = Math.PI;
  scene.add(globeMesh);

  // Clouds (slightly larger sphere)
  const cloudsGeom = new THREE.SphereGeometry(R + 0.02, 64, 64);
  const cloudTex = loader.load('https://raw.githubusercontent.com/creotiv/earth-map/master/earthcloudmaptrans.jpg');
  const cloudMat = new THREE.MeshLambertMaterial({
    map: cloudTex,
    transparent: true,
    opacity: 0.7,
    depthWrite: false
  });
  cloudMesh = new THREE.Mesh(cloudsGeom, cloudMat);
  scene.add(cloudMesh);

  // Slight star background
  const starGeo = new THREE.SphereGeometry(90, 64, 64);
  const starMat = new THREE.MeshBasicMaterial({
    side: THREE.BackSide,
    map: loader.load('https://raw.githubusercontent.com/jeromeetienne/threex.planets/master/images/starfield.jpg'),
    transparent: true,
    opacity: 0.55
  });
  const starMesh = new THREE.Mesh(starGeo, starMat);
  scene.add(starMesh);

  // Resize
  window.addEventListener('resize', onWindowResize);
}

// Resize handler
function onWindowResize() {
  const width = container.clientWidth;
  const height = container.clientHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
}

// Utility: convert lat/lon to 3D vector on sphere radius r
function latLonToVector3(lat, lon, r = 2.02) {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -r * Math.sin(phi) * Math.cos(theta),
     r * Math.cos(phi),
     r * Math.sin(phi) * Math.sin(theta)
  );
}

// Create DOM markers overlayed on the globe; these are accessible and keyboard-operable.
function createDOMMarkers() {
  // container is relative; we'll create a wrapper for markers
  let wrapper = document.getElementById('marker-wrapper');
  if (!wrapper) {
    wrapper = document.createElement('div');
    wrapper.id = 'marker-wrapper';
    wrapper.style.position = 'absolute';
    wrapper.style.left = 0;
    wrapper.style.top = 0;
    wrapper.style.width = '100%';
    wrapper.style.height = '100%';
    wrapper.style.pointerEvents = 'none'; // let children control pointer events
    container.appendChild(wrapper);
  }

  CITIES.forEach(city => {
    const el = document.createElement('div');
    el.className = 'marker';
    el.dataset.code = city.code;
    el.style.pointerEvents = 'auto';

    const btn = document.createElement('button');
    btn.setAttribute('aria-label', `${city.name} (${city.code})`);
    btn.setAttribute('role', 'button');
    btn.dataset.code = city.code;
    btn.addEventListener('click', () => onMarkerActivate(city));
    btn.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        onMarkerActivate(city);
      }
    });

    // Tooltip label (visible on hover / focus)
    const label = document.createElement('span');
    label.className = 'label';
    label.innerText = city.name;
    label.setAttribute('aria-hidden', 'true');

    el.appendChild(btn);
    el.appendChild(label);
    wrapper.appendChild(el);
    domMarkers[city.code] = { el, btn, label, city };
  });
}

// Update DOM marker positions by projecting 3D coordinates to 2D screen positions
function updateDOMMarkers() {
  const rect = container.getBoundingClientRect();
  Object.values(domMarkers).forEach(({ el, label, city }) => {
    const pos3 = latLonToVector3(city.lat, city.lon, 2.02);
    // rotate with globe model rotation applied
    const temp = pos3.clone().applyQuaternion(globeMesh.quaternion);
    const vector = temp.clone().project(camera);

    const x = (vector.x + 1) / 2 * rect.width;
    const y = (-vector.y + 1) / 2 * rect.height;
    // If behind globe (z > 0?), we can hide
    const isVisible = vector.z < 1 && vector.z > -1;
    el.style.transform = `translate(${x}px, ${y}px)`;
    el.style.opacity = isVisible ? '1' : '0.15';
    el.style.pointerEvents = isVisible ? 'auto' : 'none';
    // Slightly hide label if on back hemisphere by more opacity reduction
    label.style.opacity = isVisible ? '1' : '0.5';
  });
}

// Marker activation (click or keyboard) — animate camera and show details
function onMarkerActivate(city) {
  infoPanel.innerHTML = `<strong>${city.name}</strong><p>${city.desc}</p><p aria-hidden="true">Coordinates: ${city.lat.toFixed(4)}, ${city.lon.toFixed(4)}</p>`;
  // Smooth camera animation to focus on the city
  const target = latLonToVector3(city.lat, city.lon, 2.02).clone().multiplyScalar(2.8);
  gsap.to(camera.position, {
    duration: 1.2,
    x: target.x,
    y: target.y,
    z: target.z,
    ease: 'power2.inOut',
    onUpdate: () => camera.lookAt(0, 0, 0)
  });
  // Slight bounce on the marker
  const m = domMarkers[city.code];
  if (m) {
    gsap.fromTo(m.btn, { scale: 1 }, { duration: 0.5, scale: 1.2, yoyo: true, repeat: 1, transformOrigin: '50% 50%' });
  }
}

// Great-circle points between two vec3s (slerp-like)
function greatCirclePoints(fromV, toV, segments = 120, altitude = 1.08) {
  const points = [];
  const axis = new THREE.Vector3().crossVectors(fromV, toV).normalize();
  const angle = fromV.angleTo(toV);
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const q = new THREE.Quaternion().setFromAxisAngle(axis, angle * t);
    const p = fromV.clone().applyQuaternion(q).normalize();
    // lift away from surface to make arc
    const uplift = 1 + Math.sin(Math.PI * t) * (altitude - 1);
    p.multiplyScalar(2.02 * uplift);
    points.push(p);
  }
  return points;
}

// Create a colored arc as a THREE.Line
function createFlightArcMesh(points, color = 0x36b2ff) {
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.85 });
  const line = new THREE.Line(geometry, material);
  return line;
}

// Create a simple plane mesh (low-poly) to move along arcs
function createPlaneMesh() {
  const geom = new THREE.ConeGeometry(0.03, 0.12, 6);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffdd00, emissive: 0xffa500, metalness: 0.2, roughness: 0.5 });
  const mesh = new THREE.Mesh(geom, mat);
  // rotate so tip points forward along +Z
  mesh.rotation.x = Math.PI / 2;
  return mesh;
}

// Animate plane along points using GSAP timeline and then remove
function animatePlaneAlong(planeId, points, lifespan = 12) {
  const plane = createPlaneMesh();
  scene.add(plane);
  planeObjects[planeId] = plane;

  // Create a simple object to let GSAP update
  const obj = { t: 0 };
  const total = points.length;

  const tl = gsap.to(obj, {
    t: total - 1,
    duration: lifespan,
    ease: 'linear',
    onUpdate: () => {
      const idx = Math.floor(obj.t);
      const frac = obj.t - idx;
      const a = points[Math.max(0, Math.min(idx, total - 1))];
      const b = points[Math.max(0, Math.min(idx + 1, total - 1))];
      const pos = a.clone().lerp(b, frac);
      plane.position.copy(pos);

      // Orient plane along tangent
      const nextIdx = Math.min(idx + 1, total - 1);
      const dir = points[nextIdx].clone().sub(points[Math.max(0, nextIdx - 1)]);
      plane.lookAt(pos.clone().add(dir));
    },
    onComplete: () => {
      // Fade out and remove
      gsap.to(plane.scale, { x: 0.1, y: 0.1, z: 0.1, duration: 0.6, onComplete: () => {
        try { scene.remove(plane); } catch(e) {}
        delete planeObjects[planeId];
      }});
    }
  });

  return tl;
}

/**
 * WebSocket feed handling:
 * - on flight:new -> create arc + animate plane
 * - maintain flightArcs for later removal if needed
 */
function setupWebSocket() {
  try {
    ws = new WebSocket(WS_URL);
  } catch (e) {
    console.warn('WebSocket initialization failed:', e);
    return;
  }

  ws.addEventListener('open', () => {
    console.log('[WS] connected to', WS_URL);
  });

  ws.addEventListener('message', (ev) => {
    try {
      const data = JSON.parse(ev.data);
      if (!liveFeedEnabled) return; // ignore when feed toggled off

      if (data.type === 'flight:new') {
        const id = data.id;
        const from = data.from;
        const to = data.to;
        const lifespan = data.lifespan || 15;

        const fromV = latLonToVector3(from.lat, from.lon, 2.02);
        const toV = latLonToVector3(to.lat, to.lon, 2.02);

        const points = greatCirclePoints(fromV, toV, 160, 1.14);
        const arc = createFlightArcMesh(points, 0x6ad1ff);
        scene.add(arc);
        flightArcs[id] = { arc, createdAt: Date.now() };

        // Animate plane
        const planeTL = animatePlaneAlong('plane-' + id, points, lifespan);
        // Remove arc after lifespan + small buffer
        setTimeout(() => {
          if (flightArcs[id]) {
            try { scene.remove(flightArcs[id].arc); } catch (e) {}
            delete flightArcs[id];
          }
        }, (lifespan + 1) * 1000);

        // Optionally show toast/info
        infoPanel.innerHTML = `<strong>Flight</strong><p>${from.name} → ${to.name} • ${data.speed} kts • altitude ${data.altitude}ft</p>`;
      }

      // welcome/pong handling left minimal
      if (data.type === 'welcome') {
        console.log('WS welcome:', data.message);
      }
    } catch (e) {
      console.warn('WS parse error:', e);
    }
  });

  ws.addEventListener('close', () => {
    console.warn('[WS] connection closed, will not auto-reconnect in demo.');
  });

  ws.addEventListener('error', (err) => {
    console.error('[WS] error', err);
  });
}

// Reset camera to default view
function resetView() {
  gsap.to(camera.position, { duration: 1.2, x: 0, y: 0, z: 6, ease: 'power2.inOut', onUpdate: () => camera.lookAt(0, 0, 0) });
  controls.reset();
  camera.lookAt(0, 0, 0);
  infoPanel.innerHTML = `<strong>Trip Globe</strong><p>Explore destinations or wait for live flights to appear.</p>`;
}

// Toggle live feed (pause/resume)
function toggleFeed(btn) {
  liveFeedEnabled = !liveFeedEnabled;
  btn.setAttribute('aria-pressed', String(liveFeedEnabled));
  btn.textContent = liveFeedEnabled ? 'Toggle Live Feed' : 'Toggle Live Feed (paused)';
  infoPanel.innerHTML = `<strong>Live Feed</strong><p>${liveFeedEnabled ? 'Running' : 'Paused'}</p>`;
}

// Render loop
function animate() {
  requestAnimationFrame(animate);
  // auto rotate globe slowly
  globeMesh.rotation.y += 0.0006;
  cloudMesh.rotation.y += 0.0009;
  controls.update();

  updateDOMMarkers();
  renderer.render(scene, camera);
}

// Initialization
function init() {
  initThree();
  createDOMMarkers();
  setupWebSocket();
  animate();

  // Wire up UI buttons
  const resetBtn = document.getElementById('reset-view');
  resetBtn.addEventListener('click', resetView);

  const toggleBtn = document.getElementById('toggle-feed');
  toggleBtn.addEventListener('click', () => toggleFeed(toggleBtn));

  // Hide loading overlay when initial assets are ready
  // We wait until the globe texture is loaded; textures used in loader already start loading.
  // We'll give a short timeout for demo to ensure everything initialized.
  setTimeout(() => {
    loadingOverlay.classList.add('hidden');
    loadingOverlay.setAttribute('aria-hidden', 'true');
  }, 900);
}

// Start if container is present
if (container) {
  init();
} else {
  console.error('Globe container not found:', CONTAINER_ID);
}