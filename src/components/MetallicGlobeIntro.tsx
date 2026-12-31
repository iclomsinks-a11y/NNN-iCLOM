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
  /** Optional performance.now() timestamp matching page launch so CSS logos and globe stay locked in sync. */
  launchTimeMs?: number;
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

/**
 * Generates a soft procedural radial glow texture for comet nuclei & halos (zero external assets).
 */
function createCometGlowTexture(innerHex: string, midHex: string, outerHex: string): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, '#ffffff');
  grad.addColorStop(0.16, innerHex);
  grad.addColorStop(0.42, midHex);
  grad.addColorStop(0.72, outerHex);
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Rhythmic heartbeat pulse (0 -> ~1) for traveling comet light heads.
 */
function getCometHeartbeat(elapsedMs: number): number {
  const phase = (elapsedMs % 920) / 920;
  const beat1 = Math.exp(-Math.pow((phase - 0.14) / 0.08, 2));
  const beat2 = 0.62 * Math.exp(-Math.pow((phase - 0.34) / 0.095, 2));
  return THREE.MathUtils.clamp(beat1 + beat2, 0, 1);
}

/**
 * Creates a composite 3D pulsing comet head group (nucleus + inner glow + outer red halo).
 */
function createCometHeadGroup(
  coreColorHex: number,
  innerGlowHex: string,
  midGlowHex: string,
  outerGlowHex: string
) {
  const group = new THREE.Group();
  group.visible = false;

  const coreGeo = new THREE.SphereGeometry(0.021, 16, 16);
  const coreMat = new THREE.MeshBasicMaterial({
    color: coreColorHex,
    transparent: true,
    opacity: 1,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreMesh.renderOrder = 5;
  group.add(coreMesh);

  const innerTex = createCometGlowTexture(innerGlowHex, midGlowHex, 'rgba(255, 24, 42, 0.25)');
  const innerMat = new THREE.SpriteMaterial({
    map: innerTex,
    transparent: true,
    opacity: 1,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const innerSprite = new THREE.Sprite(innerMat);
  innerSprite.scale.setScalar(0.19);
  innerSprite.renderOrder = 5;
  group.add(innerSprite);

  const outerTex = createCometGlowTexture(midGlowHex, outerGlowHex, 'rgba(180, 0, 16, 0.0)');
  const outerMat = new THREE.SpriteMaterial({
    map: outerTex,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const outerSprite = new THREE.Sprite(outerMat);
  outerSprite.scale.setScalar(0.36);
  outerSprite.renderOrder = 4;
  group.add(outerSprite);

  const update = (pos: THREE.Vector3, visible: boolean, heartbeat: number, alpha = 1) => {
    group.visible = visible && alpha > 0.01;
    if (!group.visible) return;
    group.position.copy(pos);
    coreMesh.scale.setScalar(0.85 + heartbeat * 0.42);
    coreMat.opacity = 0.5 * alpha * (0.85 + heartbeat * 0.15);
    innerSprite.scale.setScalar(0.14 + heartbeat * 0.10);
    innerMat.opacity = 0.5 * alpha * (0.76 + heartbeat * 0.24);
    outerSprite.scale.setScalar(0.24 + heartbeat * 0.16);
    outerMat.opacity = 0.5 * alpha * (0.48 + heartbeat * 0.42);
  };

  const dispose = () => {
    coreGeo.dispose();
    coreMat.dispose();
    innerMat.dispose();
    innerTex.dispose();
    outerMat.dispose();
    outerTex.dispose();
  };

  return { group, update, dispose };
}

/**
 * Flat solid-color trail shader rendering a crisp, fixed-width uniform line (zero gradient)
 * revealed directly behind the traveling comet head.
 */
function createCometTrailMaterial(colorHex: number, opacity = 1.0) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uHead: { value: 0.0 },
      uStart: { value: 0.0 },
      uOpacity: { value: opacity },
      uColor: { value: new THREE.Color(colorHex) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uHead;
      uniform float uStart;
      uniform float uOpacity;
      uniform vec3 uColor;
      varying vec2 vUv;

      void main() {
        if (vUv.x > uHead || vUv.x < uStart) discard;
        gl_FragColor = vec4(uColor, uOpacity);
      }
    `,
  });
}

/**
 * Flat solid-color split-band trail shader (zero gradient) dividing the tube horizontally
 * in view space: top half in `topColorHex` and bottom half in `bottomColorHex`.
 */
function createSplitCometTrailMaterial(
  topColorHex: number,
  bottomColorHex: number,
  opacity = 1.0
) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uHead: { value: 0.0 },
      uStart: { value: 0.0 },
      uOpacity: { value: opacity },
      uTopColor: { value: new THREE.Color(topColorHex) },
      uBottomColor: { value: new THREE.Color(bottomColorHex) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vViewNormal;
      void main() {
        vUv = uv;
        vViewNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uHead;
      uniform float uStart;
      uniform float uOpacity;
      uniform vec3 uTopColor;
      uniform vec3 uBottomColor;
      varying vec2 vUv;
      varying vec3 vViewNormal;

      void main() {
        if (vUv.x > uHead || vUv.x < uStart) discard;
        float topMask = smoothstep(-0.025, 0.025, normalize(vViewNormal).y);
        vec3 color = mix(uBottomColor, uTopColor, topMask);
        gl_FragColor = vec4(color, uOpacity);
      }
    `,
  });
}

/**
 * Self-contained 2D Canvas orthographic globe renderer used automatically if WebGL is unavailable
 * or context-lost (e.g., restricted localhost desktop WebViews). Mirrors the exact same visual spec,
 * 24s/rev W->E spin, pure #000000 ocean, titanium territories, platinum Spain/China, comet trails,
 * radio waves, and uppercase MÁLAGA / DAZHOU labels.
 */
function startCanvas2DFallbackGlobe(
  container: HTMLDivElement,
  startTime: number,
  onDone: () => void
): () => void {
  const canvas = document.createElement('canvas');
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  container.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const t = window.setTimeout(onDone, 16500);
    return () => {
      window.clearTimeout(t);
      if (canvas.parentNode === container) container.removeChild(canvas);
    };
  }

  const topo = countriesAtlas as unknown as Topology<{
    countries: GeometryCollection<{ name?: string }>;
  }>;
  const countriesFC = feature(topo, topo.objects.countries) as unknown as {
    features: CountryGeoFeature[];
  };
  const titaniumShades = ['#6e7989', '#8a96a8', '#a3afbf', '#7b8798', '#b4c0d0', '#929eb0'];

  const REV_MS = 24000;
  const OMEGA_DEG_PER_MS = 360 / REV_MS;
  const GLOBE_FADE_END_MS = 4600;
  const INITIAL_OFFSET_DEG = 43;
  const MALAGA_CENTER_MS = GLOBE_FADE_END_MS + (INITIAL_OFFSET_DEG / 360) * REV_MS;
  const WAVES_START_MS = MALAGA_CENTER_MS - 680;
  const INCOMING_START_MS = WAVES_START_MS + 180 + 500;
  const INCOMING_DURATION_MS = 500;
  const INCOMING_END_MS = INCOMING_START_MS + INCOMING_DURATION_MS;
  const OUTGOING_START_MS = MALAGA_CENTER_MS + REV_MS / 8;
  const spanDeg = SICHUAN_LON - MALAGA_LON;
  const SICHUAN_CENTER_MS = MALAGA_CENTER_MS + (spanDeg / 360) * REV_MS;
  const DAZHOU_ARRIVAL_MS = SICHUAN_CENTER_MS - 140;
  const OUTGOING_DURATION_MS = DAZHOU_ARRIVAL_MS - OUTGOING_START_MS;
  const TOTAL_MS = Math.round(SICHUAN_CENTER_MS + 1500);

  let disposed = false;
  let rafId = 0;
  let completed = false;

  const projectPoint = (
    latDeg: number,
    lonDeg: number,
    centerLatDeg: number,
    centerLonDeg: number,
    cx: number,
    cy: number,
    radius: number,
    altFactor = 1
  ) => {
    const phi = degToRad(latDeg);
    const phi0 = degToRad(centerLatDeg);
    const lam = degToRad(lonDeg - centerLonDeg);
    const cosPhi = Math.cos(phi);
    const sinPhi = Math.sin(phi);
    const cosPhi0 = Math.cos(phi0);
    const sinPhi0 = Math.sin(phi0);
    const cosLam = Math.cos(lam);
    const z = sinPhi0 * sinPhi + cosPhi0 * cosPhi * cosLam;
    const x = radius * altFactor * cosPhi * Math.sin(lam);
    const y = radius * altFactor * (cosPhi0 * sinPhi - sinPhi0 * cosPhi * cosLam);
    return { x: cx + x, y: cy - y, z };
  };

  const drawGeo = (
    geom: CountryGeoFeature['geometry'],
    centerLat: number,
    centerLon: number,
    cx: number,
    cy: number,
    radius: number
  ) => {
    const drawRings = (rings: number[][][]) => {
      for (const ring of rings) {
        let drawing = false;
        for (let i = 0; i < ring.length; i++) {
          const [lon, lat] = ring[i];
          const p = projectPoint(lat, lon, centerLat, centerLon, cx, cy, radius);
          if (p.z > -0.04) {
            if (!drawing) {
              ctx.moveTo(p.x, p.y);
              drawing = true;
            } else {
              ctx.lineTo(p.x, p.y);
            }
          } else {
            drawing = false;
          }
        }
      }
    };
    ctx.beginPath();
    if (geom.type === 'Polygon') {
      drawRings(geom.coordinates);
    } else if (geom.type === 'MultiPolygon') {
      for (const poly of geom.coordinates) drawRings(poly);
    }
  };

  const tick = () => {
    if (disposed) return;
    const elapsed = performance.now() - startTime;
    const w = Math.max(1, container.clientWidth || Math.min(window.innerWidth, 680));
    const h = Math.max(1, container.clientHeight || Math.round(window.innerHeight * 0.56));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);

    const radius = Math.min(w, h) * 0.42;
    const cx = w / 2;
    const cy = h / 2;

    const centerLon =
      elapsed <= SICHUAN_CENTER_MS
        ? MALAGA_LON + (elapsed - MALAGA_CENTER_MS) * OMEGA_DEG_PER_MS
        : SICHUAN_LON + 3.2 * easeOutCubic(THREE.MathUtils.clamp((elapsed - SICHUAN_CENTER_MS) / 1500, 0, 1));
    const tiltProgress = THREE.MathUtils.clamp(
      (elapsed - MALAGA_CENTER_MS) / (SICHUAN_CENTER_MS - MALAGA_CENTER_MS),
      0,
      1
    );
    const centerLat = THREE.MathUtils.lerp(35, 31, easeInOutCubic(tiltProgress));

    // Pure black sphere base + thin titanium limb
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = '#000000';
    ctx.fill();
    ctx.clip();

    const highlighted: CountryGeoFeature[] = [];
    for (let i = 0; i < countriesFC.features.length; i++) {
      const feat = countriesFC.features[i];
      if (!feat.geometry) continue;
      const idStr = String(feat.id ?? '').padStart(3, '0');
      if (idStr === SPAIN_ISO || idStr === CHINA_ISO) {
        highlighted.push(feat);
        continue;
      }
      drawGeo(feat.geometry, centerLat, centerLon, cx, cy, radius);
      ctx.fillStyle = titaniumShades[i % titaniumShades.length];
      ctx.fill();
      ctx.strokeStyle = 'rgba(220,230,244,0.55)';
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }

    for (const feat of highlighted) {
      drawGeo(feat.geometry, centerLat, centerLon, cx, cy, radius);
      ctx.fillStyle = '#fff6dc';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    ctx.restore();

    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(220,230,245,0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Radio waves + MÁLAGA / DAZHOU labels + rays
    const waveElapsed = Math.max(0, elapsed - WAVES_START_MS);
    const malagaEnvelope =
      elapsed >= WAVES_START_MS && elapsed < OUTGOING_START_MS + 1100
        ? THREE.MathUtils.clamp(waveElapsed / 250, 0, 1) *
          THREE.MathUtils.clamp(1 - (elapsed - OUTGOING_START_MS) / 1100, 0, 1)
        : 0;

    const malagaPt = projectPoint(MALAGA_LAT, MALAGA_LON, centerLat, centerLon, cx, cy, radius, 1.005);
    const dazhouPt = projectPoint(SICHUAN_LAT, SICHUAN_LON, centerLat, centerLon, cx, cy, radius, 1.005);

    const drawWavesAndLabel = (
      pt: { x: number; y: number; z: number },
      lat: number,
      lon: number,
      env: number,
      localElapsed: number,
      label: string
    ) => {
      if (env <= 0.01 || pt.z <= 0) return;
      for (let i = 0; i < 3; i++) {
        const cycle = ((localElapsed / 1000) + i / 3) % 1;
        const rPx = (0.04 + cycle * 0.14) * radius;
        const op = Math.sin(cycle * Math.PI) * 0.9 * env;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, rPx, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255,246,220,${op.toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      const lblPt = projectPoint(lat - 7.5, lon, centerLat, centerLon, cx, cy, radius, 1.02);
      ctx.save();
      ctx.globalAlpha = env;
      ctx.font = '200 18px "Inter", "Helvetica Neue", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0,0,0,0.95)';
      ctx.strokeText(label, lblPt.x, lblPt.y);
      ctx.fillStyle = '#fff8e2';
      ctx.fillText(label, lblPt.x, lblPt.y);
      ctx.restore();
    };

    const heartbeat = getCometHeartbeat(elapsed);

    const drawCometArc = (
      fromEast: boolean,
      fracStart: number,
      fracEnd: number,
      coreColor: string,
      wakeRgb: [number, number, number],
      coreRgb: [number, number, number],
      baseWidth: number,
      headVisible: boolean,
      alpha = 1,
      splitTopBottom = false
    ) => {
      if (fracEnd <= fracStart || alpha <= 0.01) return;
      const steps = 64;
      let headPt: { x: number; y: number; z: number } | null = null;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const buildPath = (yOffset = 0) => {
        ctx.beginPath();
        let started = false;
        for (let i = 0; i <= steps; i++) {
          const f = i / steps;
          if (f < fracStart || f > fracEnd) {
            started = false;
            continue;
          }
          const t = fromEast ? 1 - f : f;
          const lon = THREE.MathUtils.lerp(MALAGA_LON, SICHUAN_LON, t);
          const lat =
            THREE.MathUtils.lerp(MALAGA_LAT, SICHUAN_LAT, t) +
            Math.sin(t * Math.PI) * (fromEast ? 7 : -4.5);
          const alt = 1.01 + Math.sin(t * Math.PI) * 0.16;
          const p = projectPoint(lat, lon, centerLat, centerLon, cx, cy, radius, alt);
          if (p.z > -0.1) {
            if (!started) {
              ctx.moveTo(p.x, p.y + yOffset);
              started = true;
            } else {
              ctx.lineTo(p.x, p.y + yOffset);
            }
            if (yOffset === 0) headPt = p;
          } else {
            started = false;
          }
        }
      };

      if (splitTopBottom) {
        // Horizontal split band: top half solid yellow, bottom half solid red (zero gradient)
        const stripeWidth = baseWidth * 1.05;
        buildPath(0); // populate headPt
        buildPath(-stripeWidth * 0.5);
        ctx.strokeStyle = `rgba(${coreRgb[0]},${coreRgb[1]},${coreRgb[2]},${(0.96 * alpha).toFixed(3)})`;
        ctx.lineWidth = stripeWidth;
        ctx.stroke();

        buildPath(stripeWidth * 0.5);
        ctx.strokeStyle = `rgba(${wakeRgb[0]},${wakeRgb[1]},${wakeRgb[2]},${(0.96 * alpha).toFixed(3)})`;
        ctx.lineWidth = stripeWidth;
        ctx.stroke();
      } else {
        // Fixed solid uniform two-tone line (zero gradient along wake)
        buildPath();
        ctx.strokeStyle = `rgba(${wakeRgb[0]},${wakeRgb[1]},${wakeRgb[2]},${(0.85 * alpha).toFixed(3)})`;
        ctx.lineWidth = baseWidth * 2.1;
        ctx.stroke();

        buildPath();
        ctx.strokeStyle = `rgba(${coreRgb[0]},${coreRgb[1]},${coreRgb[2]},${(0.95 * alpha).toFixed(3)})`;
        ctx.lineWidth = baseWidth;
        ctx.stroke();
      }

      // Pulsing comet head light at half intensity
      if (headVisible && headPt) {
        const pt = headPt as { x: number; y: number; z: number };
        if (pt.z > -0.05) {
          const glowR = (8 + heartbeat * 7) * (radius / 180);
          const grad = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, glowR);
          grad.addColorStop(0.0, `rgba(255,255,255,${(0.5 * alpha).toFixed(3)})`);
          grad.addColorStop(0.28, coreColor);
          grad.addColorStop(0.58, `rgba(${wakeRgb[0]},${wakeRgb[1]},${wakeRgb[2]},${(0.35 * alpha).toFixed(3)})`);
          grad.addColorStop(1.0, `rgba(${wakeRgb[0]},${wakeRgb[1]},${wakeRgb[2]},0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, glowR, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    };

    // Comet 1: Dazhou -> Málaga (top yellow + bottom red, Chinese flag split)
    const inProg = easeOutCubic(
      THREE.MathUtils.clamp((elapsed - INCOMING_START_MS) / INCOMING_DURATION_MS, 0, 1)
    );
    const revProg = THREE.MathUtils.clamp(
      (elapsed - INCOMING_END_MS) / (DAZHOU_ARRIVAL_MS - INCOMING_END_MS),
      0,
      1
    );
    if (elapsed >= INCOMING_START_MS) {
      drawCometArc(
        true,
        THREE.MathUtils.lerp(0.24, 0, revProg),
        THREE.MathUtils.lerp(0.24, 1, inProg),
        'rgba(255,222,0,0.85)',
        [238, 28, 37],
        [255, 222, 0],
        2.6,
        elapsed < INCOMING_END_MS + 350,
        elapsed > OUTGOING_START_MS ? 0.68 : 1,
        true
      );
    }

    // Comet 2: Málaga -> Dazhou (yellow + red)
    const outProg = easeInOutCubic(
      THREE.MathUtils.clamp((elapsed - OUTGOING_START_MS) / OUTGOING_DURATION_MS, 0, 1)
    );
    if (elapsed >= OUTGOING_START_MS) {
      drawCometArc(
        false,
        0,
        outProg,
        'rgba(255,232,72,1)',
        [255, 32, 42],
        [255, 232, 72],
        3.0,
        elapsed < DAZHOU_ARRIVAL_MS + 400,
        1
      );
    }

    drawWavesAndLabel(malagaPt, MALAGA_LAT, MALAGA_LON, malagaEnvelope, waveElapsed, 'M Á L A G A');
    const sichuanEnvelope = THREE.MathUtils.clamp((elapsed - DAZHOU_ARRIVAL_MS) / 280, 0, 1);
    drawWavesAndLabel(
      dazhouPt,
      SICHUAN_LAT,
      SICHUAN_LON,
      sichuanEnvelope,
      Math.max(0, elapsed - DAZHOU_ARRIVAL_MS),
      'D A Z H O U'
    );

    if (elapsed >= TOTAL_MS) {
      if (!completed) {
        completed = true;
        onDone();
      }
      return;
    }
    rafId = requestAnimationFrame(tick);
  };

  rafId = requestAnimationFrame(tick);
  return () => {
    disposed = true;
    cancelAnimationFrame(rafId);
    if (canvas.parentNode === container) container.removeChild(canvas);
  };
}

export function MetallicGlobeIntro({
  onComplete,
  launchTimeMs,
  className = '',
}: MetallicGlobeIntroProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onCompleteRef = useRef(onComplete);
  const launchTimeRef = useRef(launchTimeMs ?? performance.now());

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    if (typeof launchTimeMs === 'number') {
      launchTimeRef.current = launchTimeMs;
    }
  }, [launchTimeMs]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const startTime = launchTimeRef.current;
    let fallbackCleanup: (() => void) | null = null;

    // Non-destructive software GL detection (never calls loseContext so StrictMode remounts remain rock-solid)
    let isSoftwareGl = false;
    try {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (!gl) {
        fallbackCleanup = startCanvas2DFallbackGlobe(container, startTime, () =>
          onCompleteRef.current?.()
        );
        return () => fallbackCleanup?.();
      }
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      fallbackCleanup = startCanvas2DFallbackGlobe(container, startTime, () =>
        onCompleteRef.current?.()
      );
      return () => fallbackCleanup?.();
    }

    const width = Math.max(1, container.clientWidth || Math.min(window.innerWidth, 680));
    const height = Math.max(1, container.clientHeight || Math.round(window.innerHeight * 0.56));

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
    camera.position.set(0, 0.06, 4.9);
    camera.lookAt(0, 0, 0);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'default',
        alpha: false,
      });
    } catch {
      fallbackCleanup = startCanvas2DFallbackGlobe(container, startTime, () =>
        onCompleteRef.current?.()
      );
      return () => fallbackCleanup?.();
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.32;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.setClearColor(0x000000, 1);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    container.appendChild(renderer.domElement);

    // Studio environment reflection map for authentic high-contrast titanium & brushed steel highlights
    let envRT: THREE.WebGLRenderTarget | null = null;
    try {
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envRT = pmremGenerator.fromScene(roomEnv, 0.04);
      scene.environment = envRT.texture;
      roomEnv.dispose();
      pmremGenerator.dispose();
    } catch {
      envRT = null;
    }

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
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      side: THREE.FrontSide,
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
      0xfff6dc
    );
    spinPivot.add(malagaWaves.group);

    const sichuanWaves = createRadioWaveGroup(
      latLonToVec3(SICHUAN_LAT, SICHUAN_LON, GLOBE_RADIUS * 1.01),
      0xfff6dc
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

    // Part 5: Twin Comet Beams — Half-Intensity Pulsing Heads leaving Solid Fixed Lines (zero gradient):
    // Comet 1 (From Dazhou -> Málaga): Split horizontal band — top half YELLOW, bottom half RED (Chinese flag)
    const incomingCurve = buildEurasianArcCurve(true, 0.22, 7.0, 120);
    const incomingGeo = new THREE.TubeGeometry(incomingCurve, 120, 0.0145, 16, false);
    const incomingMat = createSplitCometTrailMaterial(0xffde00, 0xee1c25, 0.96);
    const incomingMesh = new THREE.Mesh(incomingGeo, incomingMat);
    incomingMesh.renderOrder = 3;
    incomingMesh.visible = false;
    spinPivot.add(incomingMesh);

    const incomingHead = createCometHeadGroup(
      0xffe44d,
      'rgba(255, 222, 0, 0.5)',
      'rgba(238, 28, 37, 0.45)',
      'rgba(210, 16, 28, 0.25)'
    );
    spinPivot.add(incomingHead.group);

    // Comet 2 (From Málaga -> Dazhou): Solid YELLOW core line + solid RED outer line
    const outgoingCurve = buildEurasianArcCurve(false, 0.26, -4.5, 120);
    const outgoingGeo = new THREE.TubeGeometry(outgoingCurve, 120, 0.0076, 8, false);
    const outgoingMat = createCometTrailMaterial(0xffe94d, 0.96);
    const outgoingMesh = new THREE.Mesh(outgoingGeo, outgoingMat);
    outgoingMesh.renderOrder = 3;
    outgoingMesh.visible = false;
    spinPivot.add(outgoingMesh);

    const outgoingHaloGeo = new THREE.TubeGeometry(outgoingCurve, 120, 0.015, 8, false);
    const outgoingHaloMat = createCometTrailMaterial(0xff2430, 0.82);
    const outgoingHaloMesh = new THREE.Mesh(outgoingHaloGeo, outgoingHaloMat);
    outgoingHaloMesh.renderOrder = 2;
    outgoingHaloMesh.visible = false;
    spinPivot.add(outgoingHaloMesh);

    const outgoingHead = createCometHeadGroup(
      0xfff08a,
      'rgba(255, 232, 72, 0.5)',
      'rgba(255, 36, 44, 0.45)',
      'rgba(210, 14, 24, 0.26)'
    );
    spinPivot.add(outgoingHead.group);

    const _cometPosTmp = new THREE.Vector3();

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
    const INITIAL_OFFSET_DEG = 43; // Exact optical center of the right half of the globe at full fade-in (cos(36.7°)*sin(43°) ≈ 0.55R)
    const MALAGA_CENTER_MS = GLOBE_FADE_END_MS + (INITIAL_OFFSET_DEG / 360) * REV_MS; // ~7466.7ms (Málaga dead-center)
    const WAVES_START_MS = MALAGA_CENTER_MS - 680; // ~6787ms (waves + MÁLAGA emit first as Spain nears center)
    const INCOMING_START_MS = WAVES_START_MS + 180 + 500; // +0.5s delay (~7467ms)
    const INCOMING_DURATION_MS = 500; // Crisp 500ms sweep from East into Málaga
    const INCOMING_END_MS = INCOMING_START_MS + INCOMING_DURATION_MS; // ~7967ms
    const OUTGOING_START_MS = MALAGA_CENTER_MS + REV_MS / 8; // ~10466.7ms (+1/8 turn = 3000ms past center)

    const spanDeg = SICHUAN_LON - MALAGA_LON; // 112.07° East
    const SICHUAN_CENTER_MS = MALAGA_CENTER_MS + (spanDeg / 360) * REV_MS; // ~14938ms (Dazhou dead-center)
    const DAZHOU_ARRIVAL_MS = SICHUAN_CENTER_MS - 140; // Ray arrives cleanly as Dazhou centers
    const OUTGOING_DURATION_MS = DAZHOU_ARRIVAL_MS - OUTGOING_START_MS; // ~4331ms
    const TOTAL_MS = Math.round(SICHUAN_CENTER_MS + 1500); // Hold Dazhou waves + "DAZHOU" label ~1.5s

    const malagaCenterRotY = -Math.PI / 2 - degToRad(MALAGA_LON);
    const sichuanCenterRotY = -Math.PI / 2 - degToRad(SICHUAN_LON);
    const startTiltX = degToRad(35);
    const endTiltX = degToRad(31);

    // Initialize position already aligned with continuous 24s/rev rotation
    spinPivot.rotation.y = malagaCenterRotY - (0 - MALAGA_CENTER_MS) * OMEGA_RAD_PER_MS;
    tiltPivot.rotation.x = startTiltX;

    let lastW = 0;
    let lastH = 0;
    let resizeRafId = 0;
    let completed = false;
    let disposed = false;
    let frameId = 0;
    let lastDrawTime = 0;

    const updateSize = () => {
      if (disposed || !container) return;
      const w = Math.max(1, container.clientWidth || Math.min(window.innerWidth, 680));
      const h = Math.max(1, container.clientHeight || Math.round(window.innerHeight * 0.56));
      if (w === lastW && h === lastH) return;
      lastW = w;
      lastH = h;
      camera.aspect = w / h;
      const minFitZ = w < h ? 4.9 / Math.max(0.72, w / h) : 4.65;
      camera.position.z = THREE.MathUtils.clamp(minFitZ, 4.55, 6.2);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    updateSize();

    const resizeObserver = new ResizeObserver(() => {
      if (disposed || resizeRafId) return;
      resizeRafId = requestAnimationFrame(() => {
        resizeRafId = 0;
        updateSize();
      });
    });
    resizeObserver.observe(container);

    // Guaranteed failsafe transition to module home screen even if a tab throttles rAF
    const remainingToFinish = Math.max(400, TOTAL_MS + 250 - (performance.now() - startTime));
    const failsafeTimer = window.setTimeout(() => {
      if (!disposed && !completed) {
        completed = true;
        onCompleteRef.current?.();
      }
    }, remainingToFinish);

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      if (disposed || fallbackCleanup) return;
      cancelAnimationFrame(frameId);
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      fallbackCleanup = startCanvas2DFallbackGlobe(container, startTime, () => {
        if (!completed) {
          completed = true;
          onCompleteRef.current?.();
        }
      });
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

    const tick = () => {
      if (disposed || fallbackCleanup) return;
      const now = performance.now();
      const elapsed = now - startTime;

      if (isSoftwareGl && now - lastDrawTime < 30 && elapsed < TOTAL_MS) {
        frameId = requestAnimationFrame(tick);
        return;
      }
      lastDrawTime = now;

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

      const heartbeat = getCometHeartbeat(elapsed);

      // 2. SECOND: Comet #1 travels FROM DAZHOU -> MÁLAGA (top yellow / bottom red, delayed +0.5s)
      if (elapsed < INCOMING_START_MS) {
        incomingMesh.visible = false;
        incomingHead.update(_cometPosTmp, false, heartbeat, 0);
      } else {
        const incomingProgress = easeOutCubic(
          THREE.MathUtils.clamp((elapsed - INCOMING_START_MS) / INCOMING_DURATION_MS, 0, 1)
        );
        const originReveal = THREE.MathUtils.clamp(
          (elapsed - INCOMING_END_MS) / (DAZHOU_ARRIVAL_MS - INCOMING_END_MS),
          0,
          1
        );
        const startFrac = THREE.MathUtils.lerp(0.24, 0, originReveal);
        const headFrac = THREE.MathUtils.lerp(0.24, 1.0, incomingProgress);
        const inOpacity = elapsed > OUTGOING_START_MS ? 0.68 : 1.0;

        incomingMesh.visible = true;
        incomingMat.uniforms.uStart.value = startFrac;
        incomingMat.uniforms.uHead.value = headFrac;
        incomingMat.uniforms.uOpacity.value = inOpacity * 0.96;

        const headFadeOut = THREE.MathUtils.clamp(1 - (elapsed - INCOMING_END_MS) / 360, 0, 1);
        incomingCurve.getPointAt(THREE.MathUtils.clamp(headFrac, 0, 1), _cometPosTmp);
        incomingHead.update(_cometPosTmp, elapsed < INCOMING_END_MS + 360, heartbeat, headFadeOut);
      }

      // 3. THIRD (+1/8 turn past center): Comet #2 travels FROM MÁLAGA -> DAZHOU (yellow & red, solid fixed line)
      if (elapsed < OUTGOING_START_MS) {
        outgoingMesh.visible = false;
        outgoingHaloMesh.visible = false;
        outgoingHead.update(_cometPosTmp, false, heartbeat, 0);
      } else {
        const outRaw = THREE.MathUtils.clamp(
          (elapsed - OUTGOING_START_MS) / OUTGOING_DURATION_MS,
          0,
          1
        );
        const rayProgress = easeInOutCubic(outRaw);

        outgoingMesh.visible = true;
        outgoingHaloMesh.visible = true;
        outgoingMat.uniforms.uStart.value = 0.0;
        outgoingMat.uniforms.uHead.value = rayProgress;
        outgoingMat.uniforms.uOpacity.value = 0.96;

        outgoingHaloMat.uniforms.uStart.value = 0.0;
        outgoingHaloMat.uniforms.uHead.value = rayProgress;
        outgoingHaloMat.uniforms.uOpacity.value = 0.82;

        const headFadeOut = THREE.MathUtils.clamp(1 - (elapsed - DAZHOU_ARRIVAL_MS) / 420, 0, 1);
        outgoingCurve.getPointAt(THREE.MathUtils.clamp(rayProgress, 0, 1), _cometPosTmp);
        outgoingHead.update(_cometPosTmp, elapsed < DAZHOU_ARRIVAL_MS + 420, heartbeat, headFadeOut);
      }

      // 4. WHEN RAY ARRIVES AT DAZHOU: emit high-contrast radio waves + fade in "DAZHOU" tightly underneath
      const sichuanEnvelope = THREE.MathUtils.clamp((elapsed - DAZHOU_ARRIVAL_MS) / 280, 0, 1);
      for (const r of sichuanWaves.rings) {
        const cycle = ((Math.max(0, elapsed - DAZHOU_ARRIVAL_MS) / 920) + r.phase) % 1;
        r.mesh.scale.setScalar(0.35 + cycle * 4.6);
        r.mat.opacity = Math.sin(cycle * Math.PI) * 0.94 * sichuanEnvelope;
      }
      dazhouLabel.material.opacity = sichuanEnvelope;

      renderer.render(scene, camera);

      if (elapsed >= TOTAL_MS) {
        if (!completed) {
          completed = true;
          onCompleteRef.current?.();
        }
        return;
      }

      frameId = requestAnimationFrame(tick);
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    tick();

    return () => {
      disposed = true;
      window.clearTimeout(failsafeTimer);
      cancelAnimationFrame(frameId);
      if (resizeRafId) cancelAnimationFrame(resizeRafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost, false);
      fallbackCleanup?.();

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
      incomingHead.dispose();
      outgoingGeo.dispose();
      outgoingMat.dispose();
      outgoingHaloGeo.dispose();
      outgoingHaloMat.dispose();
      outgoingHead.dispose();

      textures.albedoMap.dispose();
      textures.alphaMap.dispose();
      textures.metalnessMap.dispose();
      textures.roughnessMap.dispose();
      textures.bumpMap.dispose();
      textures.emissiveMap.dispose();
      envRT?.dispose();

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
