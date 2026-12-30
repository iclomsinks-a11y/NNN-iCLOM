'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import countriesAtlas from 'world-atlas/countries-110m.json';

interface MetallicGlobeIntroProps {
  /** Called once the globe finishes rotating from Málaga (Spain) to Sichuan (China) and settles. */
  onComplete?: () => void;
  /** Optional className for sizing container. */
  className?: string;
}

interface CountryGeoFeature {
  type: 'Feature';
  id?: string | number;
  properties?: { name?: string };
  geometry:
    | { type: 'Polygon'; coordinates: number[][][] }
    | { type: 'MultiPolygon'; coordinates: number[][][][] };
}

const SPAIN_ISO = '724';
const CHINA_ISO = '156';

// Exact geographic coordinates:
// Southern Spain — Málaga province
const MALAGA_LAT = 36.72;
const MALAGA_LON = -4.42;

// Dazhou / Wanyuan, Sichuan Province — Huider / Huidar Automation location in China
const SICHUAN_LAT = 31.45;
const SICHUAN_LON = 107.65;

const GLOBE_RADIUS = 1.45;

// Pre-allocated helpers to keep render loop GC-free
const _malagaVec = new THREE.Vector3();
const _sichuanVec = new THREE.Vector3();
const _normalTmp = new THREE.Vector3();
const _zAxis = new THREE.Vector3(0, 0, 1);

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Matches Three.js SphereGeometry UV mapping where equirectangular
 * u = (lon + 180) / 360 and v = (lat + 90) / 180.
 */
function latLonToVec3(lat: number, lon: number, radius: number, out = new THREE.Vector3()): THREE.Vector3 {
  const latRad = degToRad(lat);
  const lonRad = degToRad(lon);
  const cosLat = Math.cos(latRad);
  out.set(
    radius * cosLat * Math.cos(lonRad),
    radius * Math.sin(latRad),
    -radius * cosLat * Math.sin(lonRad)
  );
  return out;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Draw GeoJSON Polygon / MultiPolygon rings onto an equirectangular 2D canvas.
 * Splits antimeridian jumps (>180 deg) cleanly to prevent horizontal streaks.
 */
function traceGeoFeature(
  ctx: CanvasRenderingContext2D,
  geom: CountryGeoFeature['geometry'],
  width: number,
  height: number
) {
  const drawRings = (rings: number[][][]) => {
    for (const ring of rings) {
      if (ring.length < 2) continue;
      let prevLon: number | null = null;
      for (let i = 0; i < ring.length; i++) {
        const [lon, lat] = ring[i];
        const x = ((lon + 180) / 360) * width;
        const y = ((90 - lat) / 180) * height;
        if (i === 0 || (prevLon !== null && Math.abs(lon - prevLon) > 180)) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
        prevLon = lon;
      }
      ctx.closePath();
    }
  };

  ctx.beginPath();
  if (geom.type === 'Polygon') {
    drawRings(geom.coordinates);
  } else if (geom.type === 'MultiPolygon') {
    for (const polygon of geom.coordinates) {
      drawRings(polygon);
    }
  }
}

/**
 * Procedurally synthesizes aligned PBR textures directly from real world-atlas country polygons:
 * - Sea / ocean: transparent in alphaMap so the inner pure-#000000 core sphere renders total black
 * - Continents: brushed titanium & machined steel gray tones with fine metallic grain
 * - Spain (724) & China (156): mirror-polished platinum-chrome with subtle champagne-silver highlight
 */
function buildGlobeTextures(maxAnisotropy: number, isSoftwareGl: boolean) {
  const width = isSoftwareGl ? 1024 : 2048;
  const height = width / 2;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = width;
  albedoCanvas.height = height;
  const aCtx = albedoCanvas.getContext('2d')!;

  const alphaCanvas = document.createElement('canvas');
  alphaCanvas.width = width;
  alphaCanvas.height = height;
  const alCtx = alphaCanvas.getContext('2d')!;

  const metalCanvas = document.createElement('canvas');
  metalCanvas.width = width;
  metalCanvas.height = height;
  const mCtx = metalCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const rCtx = roughCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bCtx = bumpCanvas.getContext('2d')!;

  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = width;
  emissiveCanvas.height = height;
  const eCtx = emissiveCanvas.getContext('2d')!;

  // 1. Ocean base: Leave albedo transparent while drawing continents so brushed grain never touches ocean
  aCtx.clearRect(0, 0, width, height);

  alCtx.fillStyle = '#000000';
  alCtx.fillRect(0, 0, width, height);

  // metalness=1 + albedo=#000000 ensures F0=0 (zero dielectric glare even on filtered coastline texels)
  mCtx.fillStyle = '#ffffff';
  mCtx.fillRect(0, 0, width, height);

  rCtx.fillStyle = '#ffffff';
  rCtx.fillRect(0, 0, width, height);

  bCtx.fillStyle = '#000000';
  bCtx.fillRect(0, 0, width, height);

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, width, height);

  const topo = countriesAtlas as unknown as Topology<{
    countries: GeometryCollection<{ name?: string }>;
  }>;
  const countriesFC = feature(topo, topo.objects.countries) as unknown as {
    features: CountryGeoFeature[];
  };

  const titaniumShades = ['#6e7989', '#8a96a8', '#a3afbf', '#7b8798', '#b4c0d0', '#929eb0'];
  const highlightedFeatures: CountryGeoFeature[] = [];

  // 2. Render all regular territories in high-contrast metallic titanium & steel gray scale
  for (let i = 0; i < countriesFC.features.length; i++) {
    const feat = countriesFC.features[i];
    if (!feat.geometry) continue;

    const idStr = String(feat.id ?? '').padStart(3, '0');
    if (idStr === SPAIN_ISO || idStr === CHINA_ISO) {
      highlightedFeatures.push(feat);
      continue;
    }

    const shade = titaniumShades[i % titaniumShades.length];

    traceGeoFeature(aCtx, feat.geometry, width, height);
    aCtx.fillStyle = shade;
    aCtx.fill();
    aCtx.strokeStyle = '#dce6f4';
    aCtx.lineWidth = Math.max(1.1, width / 1500);
    aCtx.stroke();

    traceGeoFeature(alCtx, feat.geometry, width, height);
    alCtx.fillStyle = '#ffffff';
    alCtx.fill();

    traceGeoFeature(mCtx, feat.geometry, width, height);
    mCtx.fillStyle = '#d4d4d4';
    mCtx.fill();

    traceGeoFeature(rCtx, feat.geometry, width, height);
    rCtx.fillStyle = '#383838';
    rCtx.fill();

    traceGeoFeature(bCtx, feat.geometry, width, height);
    bCtx.fillStyle = '#8e8e8e';
    bCtx.fill();
    bCtx.strokeStyle = '#2c2c2c';
    bCtx.lineWidth = Math.max(0.9, width / 1500);
    bCtx.stroke();
  }

  // Subtle horizontal brushed-steel micro-grain strictly inside continents
  aCtx.save();
  aCtx.globalCompositeOperation = 'source-atop';
  for (let y = 0; y < height; y += 2) {
    const alpha = y % 4 === 0 ? 0.08 : 0.042;
    aCtx.fillStyle = y % 6 === 0 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
    aCtx.fillRect(0, y, width, 1);
  }
  // Fill ocean behind continents with pure #000000
  aCtx.globalCompositeOperation = 'destination-over';
  aCtx.fillStyle = '#000000';
  aCtx.fillRect(0, 0, width, height);
  aCtx.restore();

  // 3. Highlight Spain (724) & China (156) in high-contrast luminous polished platinum-chrome
  for (const feat of highlightedFeatures) {
    eCtx.save();
    traceGeoFeature(eCtx, feat.geometry, width, height);
    eCtx.fillStyle = '#fff9eb';
    eCtx.fill();
    eCtx.strokeStyle = '#ffffff';
    eCtx.lineWidth = Math.max(2.4, width / 720);
    eCtx.stroke();
    eCtx.restore();

    aCtx.save();
    traceGeoFeature(aCtx, feat.geometry, width, height);
    const grad = aCtx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.5, '#fff4d6');
    grad.addColorStop(1, '#ffffff');
    aCtx.fillStyle = grad;
    aCtx.fill();
    aCtx.strokeStyle = '#ffffff';
    aCtx.lineWidth = Math.max(2.2, width / 800);
    aCtx.stroke();
    aCtx.restore();

    traceGeoFeature(alCtx, feat.geometry, width, height);
    alCtx.fillStyle = '#ffffff';
    alCtx.fill();
    alCtx.strokeStyle = '#ffffff';
    alCtx.lineWidth = Math.max(1.8, width / 900);
    alCtx.stroke();

    traceGeoFeature(mCtx, feat.geometry, width, height);
    mCtx.fillStyle = '#ffffff';
    mCtx.fill();

    traceGeoFeature(rCtx, feat.geometry, width, height);
    rCtx.fillStyle = '#181818';
    rCtx.fill();

    traceGeoFeature(bCtx, feat.geometry, width, height);
    bCtx.fillStyle = '#ffffff';
    bCtx.fill();
    bCtx.strokeStyle = '#d4d4d4';
    bCtx.lineWidth = Math.max(1.2, width / 1200);
    bCtx.stroke();
  }

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.anisotropy = maxAnisotropy;

  const alphaMap = new THREE.CanvasTexture(alphaCanvas);
  alphaMap.anisotropy = maxAnisotropy;

  const metalnessMap = new THREE.CanvasTexture(metalCanvas);
  metalnessMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = maxAnisotropy;

  const emissiveMap = new THREE.CanvasTexture(emissiveCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = maxAnisotropy;

  return { albedoMap, alphaMap, metalnessMap, roughnessMap, bumpMap, emissiveMap };
}

/**
 * Builds an elevated smooth orbital curve along the direct West <-> East Eurasian corridor
 * between Málaga, Spain (-4.42°W) and Wanyuan, Sichuan, China (+107.80°E).
 * - fromEastToMalaga = true:  Sichuan (+107.80°E) -> arrives at Málaga (-4.42°W) FROM THE EAST (E).
 * - fromEastToMalaga = false: Málaga (-4.42°W) -> launches W -> E toward Sichuan (+107.80°E).
 */
function buildEurasianArcCurve(
  fromEastToMalaga: boolean,
  peakAltitude: number,
  latCurveOffset: number,
  segments = 120
): THREE.CatmullRomCurve3 {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const rawT = i / segments;
    const t = fromEastToMalaga ? 1 - rawT : rawT;

    const lon = THREE.MathUtils.lerp(MALAGA_LON, SICHUAN_LON, t);
    const baseLat = THREE.MathUtils.lerp(MALAGA_LAT, SICHUAN_LAT, t);
    const lat = baseLat + Math.sin(t * Math.PI) * latCurveOffset;
    const alt = Math.sin(t * Math.PI) * peakAltitude;

    pts.push(latLonToVec3(lat, lon, GLOBE_RADIUS * 1.007 + alt));
  }

  return new THREE.CatmullRomCurve3(pts);
}

/**
 * Creates a tangent group of 3 ultra-subtle expanding radio-wave rings flush against the sphere surface.
 */
function createRadioWaveGroup(surfacePos: THREE.Vector3, colorHex: number) {
  const group = new THREE.Group();
  group.position.copy(surfacePos);
  _normalTmp.copy(surfacePos).normalize();
  group.quaternion.setFromUnitVectors(_zAxis, _normalTmp);

  const rings: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number }[] = [];
  const ringGeo = new THREE.RingGeometry(0.035, 0.046, 64);

  for (let i = 0; i < 3; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(ringGeo, mat);
    mesh.scale.setScalar(0.3);
    group.add(mesh);
    rings.push({ mesh, mat, phase: i / 3 });
  }

  return { group, ringGeo, rings };
}

/**
 * Draws evenly tracked uppercase thin lettering centered on a 2D canvas across all browsers.
 */
function drawTrackedCenteredText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  trackingPx: number,
  mode: 'stroke' | 'fill'
) {
  const chars = Array.from(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalWidth =
    widths.reduce((acc, w) => acc + w, 0) + Math.max(0, chars.length - 1) * trackingPx;
  let x = cx - totalWidth / 2;

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const w = widths[i];
    if (mode === 'stroke') {
      ctx.strokeText(ch, x + w / 2, cy);
    } else {
      ctx.fillText(ch, x + w / 2, cy);
    }
    x += w + trackingPx;
  }
}

/**
 * Creates a razor-crisp thin uppercase metallic city label sprite (1.5x scale) positioned
 * tightly (0.8x offset) below a radio-wave emitter.
 */
function createCityLabelSprite(
  label: string,
  surfacePos: THREE.Vector3,
  maxAnisotropy: number
) {
  const upperLabel = label.toUpperCase();
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 240;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.font =
    '200 84px "Inter", "Helvetica Neue", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  const tracking = 10;

  // High-contrast obsidian halo behind thin uppercase glyphs so text reads crisply on any terrain
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.96)';
  ctx.lineWidth = 14;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.98)';
  ctx.shadowBlur = 14;
  drawTrackedCenteredText(ctx, upperLabel, cx, cy, tracking, 'stroke');
  ctx.restore();

  const textGrad = ctx.createLinearGradient(0, cy - 42, 0, cy + 42);
  textGrad.addColorStop(0, '#ffffff');
  textGrad.addColorStop(0.5, '#fff3cf');
  textGrad.addColorStop(1, '#dce5f2');
  ctx.fillStyle = textGrad;
  drawTrackedCenteredText(ctx, upperLabel, cx, cy, tracking, 'fill');

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    opacity: 0,
    depthTest: false,
    depthWrite: false,
  });

  const sprite = new THREE.Sprite(material);
  sprite.position.copy(surfacePos);
  // 1.5x larger than previous 0.42 x 0.131
  sprite.scale.set(0.63, 0.197, 1);
  sprite.renderOrder = 6;

  return { sprite, material, texture };
}

export function MetallicGlobeIntro({ onComplete, className = '' }: MetallicGlobeIntroProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
    camera.position.set(0, 0.06, 4.9);
    camera.lookAt(0, 0, 0);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      const fallbackTimer = window.setTimeout(() => onCompleteRef.current?.(), 4300);
      return () => window.clearTimeout(fallbackTimer);
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.32;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 1);

    container.appendChild(renderer.domElement);

    // Studio environment reflection map for authentic high-contrast titanium & brushed steel highlights
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // High-contrast 3-point studio metallic lighting rig (ocean stays #000000)
    const hemiLight = new THREE.HemisphereLight(0xe4eeff, 0x0b0d12, 0.58);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7e8, 3.15);
    keyLight.position.set(3.8, 4.2, 5.2);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xc2dcff, 2.1);
    rimLight.position.set(-4.5, 1.8, -3.2);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0x9ea9b8, 0.65);
    fillLight.position.set(-2.5, -2.5, 3.0);
    scene.add(fillLight);

    // Composite Multi-Part 3D Globe Assembly
    const tiltPivot = new THREE.Group();
    const spinPivot = new THREE.Group();
    tiltPivot.add(spinPivot);
    scene.add(tiltPivot);

    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const textures = buildGlobeTextures(maxAnisotropy, isSoftwareGl);

    const segW = isSoftwareGl ? 56 : 96;
    const segH = isSoftwareGl ? 40 : 64;

    // Part 1A: Inner Ocean Core — Unlit Pure Total Black (#000000) with zero glare or reflection
    const oceanGeo = new THREE.SphereGeometry(GLOBE_RADIUS, segW, segH);
    const oceanMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    oceanMesh.renderOrder = 0;
    spinPivot.add(oceanMesh);

    // Part 1B: Outer Metallic Continent Shell — High-Contrast Titanium, Steel & Polished Platinum Spain/China
    const landGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.0018, segW, segH);
    const landMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.albedoMap,
      alphaMap: textures.alphaMap,
      metalnessMap: textures.metalnessMap,
      metalness: 1.0,
      roughnessMap: textures.roughnessMap,
      roughness: 1.0,
      bumpMap: textures.bumpMap,
      bumpScale: 0.044,
      emissive: new THREE.Color(0xfff4d6),
      emissiveMap: textures.emissiveMap,
      emissiveIntensity: 1.15,
      envMapIntensity: 1.75,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const landMesh = new THREE.Mesh(landGeo, landMat);
    landMesh.renderOrder = 1;
    spinPivot.add(landMesh);

    // Part 2: Razor-sharp High-Contrast Titanium Silhouette Rim (pure edge definition, zero bleed into black ocean)
    const rimGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.012, 64, 48);
    const rimMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(0xdce6f5) },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float ndotv = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
          float rim = pow(1.0 - ndotv, 6.2);
          gl_FragColor = vec4(uColor, rim * 0.62);
        }
      `,
    });
    const rimMesh = new THREE.Mesh(rimGeo, rimMat);
    rimMesh.renderOrder = 2;
    tiltPivot.add(rimMesh);

    // Part 3: High-Contrast Beacons & Radio Waves at Málaga (Southern Spain) and Dazhou (Sichuan, China)
    latLonToVec3(MALAGA_LAT, MALAGA_LON, GLOBE_RADIUS * 1.007, _malagaVec);
    latLonToVec3(SICHUAN_LAT, SICHUAN_LON, GLOBE_RADIUS * 1.007, _sichuanVec);

    const beaconGeo = new THREE.SphereGeometry(0.024, 16, 16);
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0xffdc85),
      emissiveIntensity: 1.9,
      metalness: 0.9,
      roughness: 0.12,
    });
    const malagaBeacon = new THREE.Mesh(beaconGeo, beaconMat);
    malagaBeacon.position.copy(_malagaVec);
    spinPivot.add(malagaBeacon);

    const sichuanBeacon = new THREE.Mesh(beaconGeo, beaconMat);
    sichuanBeacon.position.copy(_sichuanVec);
    spinPivot.add(sichuanBeacon);

    // High-contrast concentric radio-wave emitters tangent to Málaga & Dazhou
    const malagaWaves = createRadioWaveGroup(
      latLonToVec3(MALAGA_LAT, MALAGA_LON, GLOBE_RADIUS * 1.01),
      0x40f8f0
    );
    spinPivot.add(malagaWaves.group);

    const sichuanWaves = createRadioWaveGroup(
      latLonToVec3(SICHUAN_LAT, SICHUAN_LON, GLOBE_RADIUS * 1.01),
      0x44ff88
    );
    spinPivot.add(sichuanWaves.group);

    // Thin uppercase 1.5x city labels positioned tightly (0.8x spacing) below each wave emitter
    const malagaLabel = createCityLabelSprite(
      'MÁLAGA',
      latLonToVec3(MALAGA_LAT - 7.5, MALAGA_LON, GLOBE_RADIUS * 1.035),
      maxAnisotropy
    );
    spinPivot.add(malagaLabel.sprite);

    const dazhouLabel = createCityLabelSprite(
      'DAZHOU',
      latLonToVec3(SICHUAN_LAT - 7.5, SICHUAN_LON, GLOBE_RADIUS * 1.035),
      maxAnisotropy
    );
    spinPivot.add(dazhouLabel.sprite);

    // Part 5: High-Contrast Twin Luminous W <-> E Eurasian Rays:
    // Ray 1 (Incoming): originates in Dazhou, Sichuan and arrives at Málaga FROM THE EAST (E) right as Málaga hits dead center.
    const incomingCurve = buildEurasianArcCurve(true, 0.22, 7.0, 120);
    const incomingGeo = new THREE.TubeGeometry(incomingCurve, 120, 0.0045, 8, false);
    const incomingTotalIndices = incomingGeo.index ? incomingGeo.index.count : 0;
    incomingGeo.setDrawRange(0, 0);

    const incomingMat = new THREE.MeshStandardMaterial({
      color: 0xfff6cc,
      emissive: new THREE.Color(0xff2a2a),
      emissiveIntensity: 2.6,
      metalness: 0.15,
      roughness: 0.2,
      transparent: true,
      opacity: 0.98,
    });
    const incomingMesh = new THREE.Mesh(incomingGeo, incomingMat);
    spinPivot.add(incomingMesh);

    const incomingGlowGeo = new THREE.TubeGeometry(incomingCurve, 120, 0.009, 8, false);
    incomingGlowGeo.setDrawRange(0, 0);
    const incomingGlowMat = new THREE.MeshBasicMaterial({
      color: 0xff2222,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const incomingGlowMesh = new THREE.Mesh(incomingGlowGeo, incomingGlowMat);
    spinPivot.add(incomingGlowMesh);

    // Ray 2 (Outgoing): launches from Málaga eastward (W -> E) to Dazhou, Sichuan (Huider Automation) 1/8 turn after center.
    const outgoingCurve = buildEurasianArcCurve(false, 0.26, -4.5, 120);
    const outgoingGeo = new THREE.TubeGeometry(outgoingCurve, 120, 0.0092, 8, false);
    const outgoingTotalIndices = outgoingGeo.index ? outgoingGeo.index.count : 0;
    outgoingGeo.setDrawRange(0, 0);

    const outgoingMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0x22ff66),
      emissiveIntensity: 2.6,
      metalness: 0.15,
      roughness: 0.2,
    });
    const outgoingMesh = new THREE.Mesh(outgoingGeo, outgoingMat);
    spinPivot.add(outgoingMesh);

    const outgoingGlowGeo = new THREE.TubeGeometry(outgoingCurve, 120, 0.025, 8, false);
    outgoingGlowGeo.setDrawRange(0, 0);
    const outgoingGlowMat = new THREE.MeshBasicMaterial({
      color: 0x1aff66,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const outgoingGlowMesh = new THREE.Mesh(outgoingGlowGeo, outgoingGlowMat);
    spinPivot.add(outgoingGlowMesh);

    // Constant 24 seconds per full revolution (360° / 24s = 15.0°/s, W -> E viewpoint sweep):
    // 1/8 revolution = 45° = exact 3000ms!
    // Strict sequential entry:
    //   1. HUIDER (left logo):  0.00s -> 2.00s
    //   2. iCLOM  (right logo): 2.00s -> 4.00s
    //   3. Globe  (0.6s fade, x2): 4.00s -> 4.60s — ALREADY spinning smoothly at 24 s/rev!
    // At fade-in complete (4.60s): Spain/Málaga sits squarely in the center of the right half (+43° -> x ≈ 0.55R).
    // +~1/8 turn from globe start (6.80s): Málaga (+10°) begins emitting high-contrast radio waves + "MÁLAGA" underneath.
    // 6.95s -> 7.467s: Incoming East ray arrives at Málaga at EXACT DEAD CENTER (0°)!
    // +1/8 turn past center (10.467s): Málaga (-45°) launches outgoing ray to Dazhou, Sichuan, China!
    // 14.938s: Outgoing ray lands in Dazhou right as Dazhou reaches DEAD CENTER (0°), emitting Dazhou waves + "DAZHOU".
    // 16.40s: Intro concludes cleanly into the home screen with the module buttons.
    const REV_MS = 24000;
    const OMEGA_RAD_PER_MS = (2 * Math.PI) / REV_MS; // 15.0°/s

    const GLOBE_FADE_END_MS = 4600; // 4.0s start + 0.6s (x2) fade-in
    const INITIAL_OFFSET_DEG = -MALAGA_LON; // 4.42° -> Greenwich meridian (0°) dead-center when globe appears
    const MALAGA_CENTER_MS = GLOBE_FADE_END_MS + (INITIAL_OFFSET_DEG / 360) * REV_MS; // ~7466.7ms (Málaga dead-center)
    const WAVES_START_MS = MALAGA_CENTER_MS - 680; // ~6787ms (waves + MÁLAGA emit first as Spain nears center)
    const INCOMING_START_MS = WAVES_START_MS + 680; // +0.5s delayed incoming ray from East to Málaga
    const OUTGOING_START_MS = MALAGA_CENTER_MS + REV_MS / 8; // ~10466.7ms (+1/8 turn = 3000ms past center)
    const spanDeg = SICHUAN_LON - MALAGA_LON; // 112.07° East
    const SICHUAN_CENTER_MS = MALAGA_CENTER_MS + (spanDeg / 360) * REV_MS; // ~14938ms (Dazhou dead-center)
    const DAZHOU_ARRIVAL_MS = SICHUAN_CENTER_MS - 140; // Ray arrives cleanly as Dazhou centers
    const OUTGOING_DURATION_MS = DAZHOU_ARRIVAL_MS - OUTGOING_START_MS; // ~4331ms
    const INCOMING_DURATION_MS = OUTGOING_DURATION_MS; // Misma velocidad que la línea Málaga -> Dazhou
    const TOTAL_MS = Math.round(SICHUAN_CENTER_MS + 1500); // Hold Dazhou waves + "DAZHOU" label ~1.5s

    const malagaCenterRotY = -Math.PI / 2 - degToRad(MALAGA_LON);
    const sichuanCenterRotY = -Math.PI / 2 - degToRad(SICHUAN_LON);
    const startTiltX = degToRad(35);
    const endTiltX = degToRad(31);

    // Initialize position already aligned with continuous 24s/rev rotation
    spinPivot.rotation.y = malagaCenterRotY - (0 - MALAGA_CENTER_MS) * OMEGA_RAD_PER_MS;
    tiltPivot.rotation.x = startTiltX;

    const updateSize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      const minFitZ = w < h ? 4.9 / Math.max(0.72, w / h) : 4.65;
      camera.position.z = THREE.MathUtils.clamp(minFitZ, 4.55, 6.2);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    updateSize();

    const resizeObserver = new ResizeObserver(updateSize);
    resizeObserver.observe(container);

    const startTime = performance.now();
    let completed = false;
    let disposed = false;
    let frameId = 0;

    // Guaranteed failsafe transition to module home screen even if a tab throttles rAF
    const failsafeTimer = window.setTimeout(() => {
      if (!disposed && !completed) {
        completed = true;
        onCompleteRef.current?.();
      }
    }, TOTAL_MS + 200);

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext | null;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const elapsed = performance.now() - startTime;

      // Continuous constant-speed W -> E rotation (24s / revolution) right up until Dazhou centers,
      // then a gentle final micro-settle while China stays framed dead-center
      if (elapsed <= SICHUAN_CENTER_MS) {
        spinPivot.rotation.y = malagaCenterRotY - (elapsed - MALAGA_CENTER_MS) * OMEGA_RAD_PER_MS;
      } else {
        const settleT = THREE.MathUtils.clamp((elapsed - SICHUAN_CENTER_MS) / 1500, 0, 1);
        const extraRad = degToRad(3.2) * easeOutCubic(settleT);
        spinPivot.rotation.y = sichuanCenterRotY - extraRad;
      }

      const tiltProgress = THREE.MathUtils.clamp(
        (elapsed - MALAGA_CENTER_MS) / (SICHUAN_CENTER_MS - MALAGA_CENTER_MS),
        0,
        1
      );
      tiltPivot.rotation.x = THREE.MathUtils.lerp(startTiltX, endTiltX, easeInOutCubic(tiltProgress));

      // 1. FIRST: High-contrast expanding radio waves from Málaga + thin uppercase "MÁLAGA" underneath
      const waveElapsed = Math.max(0, elapsed - WAVES_START_MS);
      const malagaEnvelope =
        elapsed >= WAVES_START_MS && elapsed < OUTGOING_START_MS + 1100
          ? THREE.MathUtils.clamp(waveElapsed / 250, 0, 1) *
            THREE.MathUtils.clamp(1 - (elapsed - OUTGOING_START_MS) / 1100, 0, 1)
          : 0;
      for (const r of malagaWaves.rings) {
        const cycle = ((waveElapsed / 1050) + r.phase) % 1;
        r.mesh.scale.setScalar(0.35 + cycle * 4.4);
        r.mat.opacity = Math.sin(cycle * Math.PI) * 0.92 * malagaEnvelope;
      }
      malagaLabel.material.opacity = malagaEnvelope;

      // 2. SECOND: Incoming Ray #1 sweeps in FROM THE EAST (E) and lands in Málaga at exact DEAD CENTER
      const incomingProgress = easeOutCubic(
        THREE.MathUtils.clamp((elapsed - INCOMING_START_MS) / INCOMING_DURATION_MS, 0, 1)
      );
      if (incomingTotalIndices > 0) {
        const originReveal = THREE.MathUtils.clamp(
          (elapsed - MALAGA_CENTER_MS) / (DAZHOU_ARRIVAL_MS - MALAGA_CENTER_MS),
          0,
          1
        );
        const startFrac = THREE.MathUtils.lerp(0.28, 0, originReveal);
        const endFrac = THREE.MathUtils.lerp(0.28, 1.0, incomingProgress);
        const startIdx = Math.floor(incomingTotalIndices * startFrac);
        const count = Math.max(0, Math.floor(incomingTotalIndices * (endFrac - startFrac)));
        incomingGeo.setDrawRange(startIdx, count);
        incomingGlowGeo.setDrawRange(startIdx, count);
      }
      incomingMat.opacity = elapsed > OUTGOING_START_MS ? 0.56 : 0.98;

      // 3. THIRD (+1/8 turn past center): Outgoing Ray #2 launches Málaga -> Dazhou, Sichuan, China
      const outRaw = THREE.MathUtils.clamp(
        (elapsed - OUTGOING_START_MS) / OUTGOING_DURATION_MS,
        0,
        1
      );
      if (outgoingTotalIndices > 0) {
        const rayProgress = easeInOutCubic(outRaw);
        outgoingGeo.setDrawRange(0, Math.floor(outgoingTotalIndices * rayProgress));
        outgoingGlowGeo.setDrawRange(0, Math.floor(outgoingTotalIndices * rayProgress));
      }

      // 4. DAZHOU RADIO WAVES: emit red from INCOMING_START_MS, shift to white/green glow on DAZHOU_ARRIVAL_MS
      const sichuanEnvelope = THREE.MathUtils.clamp((elapsed - INCOMING_START_MS) / 280, 0, 1);
      const isDazhouArrival = elapsed >= DAZHOU_ARRIVAL_MS;
      for (const r of sichuanWaves.rings) {
        const cycle = ((Math.max(0, elapsed - INCOMING_START_MS) / 920) + r.phase) % 1;
        r.mesh.scale.setScalar(0.35 + cycle * 4.6);
        r.mat.color.setHex(isDazhouArrival ? 0x44ff88 : 0xff2a2a);
        r.mat.opacity = Math.sin(cycle * Math.PI) * 0.94 * sichuanEnvelope;
      }
      dazhouLabel.material.opacity = THREE.MathUtils.clamp((elapsed - DAZHOU_ARRIVAL_MS) / 280, 0, 1);

      renderer.render(scene, camera);

      if (elapsed >= TOTAL_MS) {
        if (!completed) {
          completed = true;
          onCompleteRef.current?.();
        }
        return;
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    tick();

    return () => {
      disposed = true;
      window.clearTimeout(failsafeTimer);
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();

      oceanGeo.dispose();
      oceanMat.dispose();
      landGeo.dispose();
      landMat.dispose();
      rimGeo.dispose();
      rimMat.dispose();
      beaconGeo.dispose();
      beaconMat.dispose();
      malagaWaves.ringGeo.dispose();
      malagaWaves.rings.forEach((r) => r.mat.dispose());
      sichuanWaves.ringGeo.dispose();
      sichuanWaves.rings.forEach((r) => r.mat.dispose());
      malagaLabel.material.dispose();
      malagaLabel.texture.dispose();
      dazhouLabel.material.dispose();
      dazhouLabel.texture.dispose();
      incomingGeo.dispose();
      incomingMat.dispose();
      outgoingGeo.dispose();
      outgoingMat.dispose();

      textures.albedoMap.dispose();
      textures.alphaMap.dispose();
      textures.metalnessMap.dispose();
      textures.roughnessMap.dispose();
      textures.bumpMap.dispose();
      textures.emissiveMap.dispose();
      envRT.dispose();

      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className={`w-full h-full ${className}`}
      aria-label="Globo terráqueo metálico Málaga-Sichuan"
    />
  );
}
