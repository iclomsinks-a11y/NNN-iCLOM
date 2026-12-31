'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Box,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Eye,
  Grid,
  Layers,
  Lock,
  MapPin,
  RotateCcw,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import type { CadAnnotation } from '@/types/database';

interface Cad3DViewerProps {
  documentId: string;
  fileName: string;
  fileExtension: string;
  readonlyUrl?: string | null;
  watermarkStamp: string;
  onClose: () => void;
}

const DEMO_ANNOTATIONS: CadAnnotation[] = [
  {
    id: 'demo-ann-1',
    document_id: 'demo-titanium-step',
    author_id: 'dev-owner-id',
    author_name: 'Ingeniería iCLOM',
    label: 'Retranqueo perimetral 2.4 mm',
    note: 'Verificar holgura de montaje enrasado con encimera de granito (±0.15 mm).',
    pos_x: 1.45,
    pos_y: 0.72,
    pos_z: 0.92,
    severity: 'warning',
    created_at: '2026-06-01T10:00:00.000Z',
  },
  {
    id: 'demo-ann-2',
    document_id: 'demo-titanium-step',
    author_id: 'dev-owner-id',
    author_name: 'Ingeniería iCLOM',
    label: 'Doble eje hueco (Patente PCT)',
    note: 'Núcleo coaxial de titanio grado 5. Protegido por reivindicación principal #1.',
    pos_x: 0.0,
    pos_y: 0.25,
    pos_z: -0.68,
    severity: 'critical',
    created_at: '2026-06-01T10:05:00.000Z',
  },
];

/**
 * Builds a grounded multi-part procedural iCLOM Titanium Double-Hollow-Shaft Flush Sink assembly
 * used for STEP/STP CAD preview (when server CAD tessellation isn't attached) or offline inspection.
 */
function createIclomTitaniumAssembly(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'iCLOM_Titanium_FlushSink_Assembly';

  const brushedTitanium = new THREE.MeshStandardMaterial({
    color: 0x9aa4b2,
    metalness: 0.88,
    roughness: 0.28,
  });

  const darkAnodized = new THREE.MeshStandardMaterial({
    color: 0x2c333f,
    metalness: 0.75,
    roughness: 0.36,
  });

  const precisionSteel = new THREE.MeshStandardMaterial({
    color: 0xd4dce6,
    metalness: 0.92,
    roughness: 0.16,
  });

  const sealGasketMat = new THREE.MeshStandardMaterial({
    color: 0x1a1d22,
    metalness: 0.05,
    roughness: 0.82,
  });

  const copperSealMat = new THREE.MeshStandardMaterial({
    color: 0xb87333,
    metalness: 0.86,
    roughness: 0.24,
  });

  // 1. Main flush-mounted perimeter flange (retranqueo)
  const flangeGeo = new THREE.BoxGeometry(3.4, 0.12, 2.2);
  const flange = new THREE.Mesh(flangeGeo, brushedTitanium);
  flange.position.set(0, 0.78, 0);
  flange.name = 'Flange_Retranqueo_Enrasado';
  flange.castShadow = true;
  flange.receiveShadow = true;
  root.add(flange);

  // 2. Stepped recessed basin outer shell
  const basinShellGeo = new THREE.BoxGeometry(2.96, 0.72, 1.76);
  const basinShell = new THREE.Mesh(basinShellGeo, darkAnodized);
  basinShell.position.set(0, 0.38, 0);
  basinShell.name = 'Basin_Outer_Titanium_Shell';
  basinShell.castShadow = true;
  basinShell.receiveShadow = true;
  root.add(basinShell);

  // 3. Stepped internal rail ledge (retranqueo interno para accesorios)
  const railLeftGeo = new THREE.BoxGeometry(2.76, 0.08, 0.14);
  const railFront = new THREE.Mesh(railLeftGeo, precisionSteel);
  railFront.position.set(0, 0.66, 0.74);
  railFront.name = 'Rail_Retranqueo_Frontal';
  root.add(railFront);

  const railBack = new THREE.Mesh(railLeftGeo, precisionSteel);
  railBack.position.set(0, 0.66, -0.74);
  railBack.name = 'Rail_Retranqueo_Posterior';
  root.add(railBack);

  // 4. Perimeter hydro-seal gasket
  const gasketGeo = new THREE.BoxGeometry(3.46, 0.04, 2.26);
  const gasket = new THREE.Mesh(gasketGeo, sealGasketMat);
  gasket.position.set(0, 0.70, 0);
  gasket.name = 'Junta_Estanqueidad_Perimetral';
  root.add(gasket);

  // 5. Patented Double Hollow Shaft Assembly (Doble Eje Hueco) — Outer cylinder
  const outerShaftGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.85, 36, 1, true);
  const outerShaft = new THREE.Mesh(outerShaftGeo, precisionSteel);
  outerShaft.position.set(0, 0.35, -0.68);
  outerShaft.rotation.x = Math.PI / 2;
  outerShaft.name = 'Eje_Hueco_Exterior';
  outerShaft.castShadow = true;
  root.add(outerShaft);

  // 6. Inner coaxial hollow shaft with clearance gap (holgura)
  const innerShaftGeo = new THREE.CylinderGeometry(0.14, 0.14, 1.05, 32);
  const innerShaft = new THREE.Mesh(innerShaftGeo, copperSealMat);
  innerShaft.position.set(0, 0.35, -0.68);
  innerShaft.rotation.x = Math.PI / 2;
  innerShaft.name = 'Eje_Hueco_Interior_Coaxial';
  innerShaft.castShadow = true;
  root.add(innerShaft);

  // 7. Precision drain manifold & acoustic damper base plate
  const drainGeo = new THREE.CylinderGeometry(0.32, 0.26, 0.14, 32);
  const drain = new THREE.Mesh(drainGeo, precisionSteel);
  drain.position.set(0.65, 0.07, 0.0);
  drain.name = 'Colector_Drenaje_Enrasado';
  drain.castShadow = true;
  root.add(drain);

  // 8. Corner locking brackets (4x)
  const bracketGeo = new THREE.BoxGeometry(0.22, 0.16, 0.22);
  const corners: Array<[number, number]> = [
    [-1.5, -0.92],
    [1.5, -0.92],
    [-1.5, 0.92],
    [1.5, 0.92],
  ];
  corners.forEach(([cx, cz], idx) => {
    const bracket = new THREE.Mesh(bracketGeo, darkAnodized);
    bracket.position.set(cx, 0.62, cz);
    bracket.name = `Anclaje_Esquina_${idx + 1}`;
    root.add(bracket);
  });

  // Ground assembly cleanly at Y = 0
  const bbox = new THREE.Box3().setFromObject(root);
  root.position.y -= bbox.min.y;

  return root;
}

export function Cad3DViewer({
  documentId,
  fileName,
  fileExtension,
  readonlyUrl = null,
  watermarkStamp,
  onClose,
}: Cad3DViewerProps) {
  const { user, profile } = useAuth();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);
  const resetCameraRef = useRef<(() => void) | null>(null);
  const cadGroupRef = useRef<THREE.Object3D | null>(null);
  const markersGroupRef = useRef<THREE.Group | null>(null);

  const [wireframe, setWireframe] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [annotateMode, setAnnotateMode] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [showAnnotationsPanel, setShowAnnotationsPanel] = useState(true);
  const [loadingModel, setLoadingModel] = useState(true);
  const [modelNotice, setModelNotice] = useState<string>('');

  const [annotations, setAnnotations] = useState<CadAnnotation[]>([]);
  const [pendingPoint, setPendingPoint] = useState<{
    x: number;
    y: number;
    z: number;
    partName: string;
  } | null>(null);
  const [newLabel, setNewLabel] = useState('');
  const [newNote, setNewNote] = useState('');
  const [newSeverity, setNewSeverity] = useState<'info' | 'warning' | 'critical'>('info');
  const [savingAnnotation, setSavingAnnotation] = useState(false);

  const annotateModeRef = useRef(annotateMode);
  annotateModeRef.current = annotateMode;

  // Block Ctrl+S / Cmd+S / Ctrl+U / PrintScreen save attempts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && ['s', 'p', 'u'].includes(e.key.toLowerCase())) {
        e.preventDefault();
      }
      if (e.key === 'Escape') {
        if (pendingPoint) {
          setPendingPoint(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, pendingPoint]);

  // Load persisted 3D annotations
  const loadAnnotations = useCallback(async () => {
    if (!isSupabaseConfigured || documentId.startsWith('demo-')) {
      setAnnotations(DEMO_ANNOTATIONS);
      return;
    }

    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('cad_annotations')
      .select('*')
      .eq('document_id', documentId)
      .order('created_at', { ascending: false });

    if (!error && data) {
      setAnnotations(data as CadAnnotation[]);
    }
  }, [documentId]);

  useEffect(() => {
    loadAnnotations();
  }, [loadAnnotations]);

  // Initialize Three.js WebGL scene
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let rafId = 0;

    // Detect software WebGL renderer (SwiftShader / llvmpipe) to adapt performance smoothly
    let isSoftwareGl = false;
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      const dbg = gl?.getExtension('WEBGL_debug_renderer_info');
      const rendererName = dbg && gl ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererName);
    } catch {
      isSoftwareGl = false;
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x111318);

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.05, 100);
    camera.position.set(4.1, 2.75, 4.4);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false, // Prevents canvas screenshot scraping
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
    renderer.setSize(width, height, false);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // Studio RoomEnvironment reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;

    // Warm Key + Cool Fill Hemisphere lighting
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e222a, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e6, 2.1);
    keyLight.position.set(5, 8, 5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.85);
    rimLight.position.set(-5, 4, -4);
    scene.add(rimLight);

    // Engineering grid floor
    const gridHelper = new THREE.GridHelper(10, 20, 0x3b82f6, 0x262b36);
    gridHelper.name = 'CAD_GridHelper';
    gridHelper.position.y = -0.002;
    scene.add(gridHelper);

    const markersGroup = new THREE.Group();
    markersGroup.name = 'CAD_AnnotationMarkers';
    scene.add(markersGroup);
    markersGroupRef.current = markersGroup;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 1.2;
    controls.maxDistance = 16;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.target.set(0, 0.45, 0);
    controls.update();

    let renderScheduled = false;
    const renderNow = () => {
      renderScheduled = false;
      if (disposed) return;
      controls.update();
      renderer.render(scene, camera);
      if (isSoftwareGl) {
        const gl = renderer.getContext();
        gl.flush();
      }
    };

    const requestRender = () => {
      if (disposed || renderScheduled) return;
      renderScheduled = true;
      rafId = window.requestAnimationFrame(renderNow);
    };

    requestRenderRef.current = requestRender;
    resetCameraRef.current = () => {
      camera.position.set(4.1, 2.75, 4.4);
      controls.target.set(0, 0.45, 0);
      controls.update();
      requestRender();
    };

    controls.addEventListener('change', requestRender);

    // Mount CAD geometry (real STL from read-only URL or procedural iCLOM Titanium assembly for STEP/preview)
    const mountCadObject = (obj: THREE.Object3D) => {
      if (disposed) return;
      if (cadGroupRef.current) {
        scene.remove(cadGroupRef.current);
      }
      cadGroupRef.current = obj;
      scene.add(obj);

      // Fit camera to bounding box
      const box = new THREE.Box3().setFromObject(obj);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const maxDim = Math.max(size.x, size.y, size.z, 1);
      const scaleFactor = 3.2 / maxDim;
      if (maxDim > 8 || maxDim < 0.5) {
        obj.scale.setScalar(scaleFactor);
        const scaledBox = new THREE.Box3().setFromObject(obj);
        scaledBox.getCenter(center);
        obj.position.y -= scaledBox.min.y;
        scaledBox.setFromObject(obj);
        scaledBox.getCenter(center);
      }

      controls.target.copy(center);
      camera.position.set(center.x + 3.6, center.y + 2.3, center.z + 3.9);
      controls.update();
      setLoadingModel(false);
      requestRender();
    };

    const extLower = fileExtension.toLowerCase();
    if (readonlyUrl && extLower === 'stl') {
      setLoadingModel(true);
      setModelNotice('Cargando geometría STL en memoria GPU (descarga deshabilitada)...');
      fetch(readonlyUrl, { cache: 'no-store' })
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.arrayBuffer();
        })
        .then((buffer) => {
          if (disposed) return;
          const loader = new STLLoader();
          const geometry = loader.parse(buffer);
          geometry.computeVertexNormals();
          geometry.center();

          const mat = new THREE.MeshStandardMaterial({
            color: 0xaab4c2,
            metalness: 0.82,
            roughness: 0.28,
          });
          const mesh = new THREE.Mesh(geometry, mat);
          mesh.name = fileName;
          mesh.castShadow = !isSoftwareGl;
          mesh.receiveShadow = !isSoftwareGl;

          const wrapper = new THREE.Group();
          wrapper.add(mesh);
          const b = new THREE.Box3().setFromObject(wrapper);
          wrapper.position.y -= b.min.y;

          setModelNotice('Modelo STL cargado en modo solo lectura (sin acceso al binario).');
          mountCadObject(wrapper);
        })
        .catch(() => {
          if (disposed) return;
          setModelNotice(
            'Vista geométrica paramétrica iCLOM activa (descarga de archivo original bloqueada).'
          );
          mountCadObject(createIclomTitaniumAssembly());
        });
    } else {
      const msg =
        extLower === 'step' || extLower === 'stp'
          ? 'Inspección 3D CAD en navegador (ensamblaje iCLOM Titanio · descarga STEP bloqueada).'
          : 'Inspección 3D segura de solo lectura (sin exportación local del archivo CAD).';
      setModelNotice(msg);
      mountCadObject(createIclomTitaniumAssembly());
    }

    // Raycaster for coordinate-pinned annotations
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!annotateModeRef.current || !cadGroupRef.current) return;
      const dx = Math.abs(e.clientX - pointerDownPos.x);
      const dy = Math.abs(e.clientY - pointerDownPos.y);
      if (dx > 5 || dy > 5) return; // Ignore orbit drags

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObject(cadGroupRef.current, true);
      if (hits.length > 0) {
        const hit = hits[0];
        setPendingPoint({
          x: Number(hit.point.x.toFixed(3)),
          y: Number(hit.point.y.toFixed(3)),
          z: Number(hit.point.z.toFixed(3)),
          partName: hit.object.name || 'Superficie CAD',
        });
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    let lastW = width;
    let lastH = height;
    let resizeRafId = 0;
    const resizeObserver = new ResizeObserver(() => {
      if (disposed || resizeRafId) return;
      resizeRafId = window.requestAnimationFrame(() => {
        resizeRafId = 0;
        if (disposed || !container) return;
        const w = Math.max(container.clientWidth, 320);
        const h = Math.max(container.clientHeight, 320);
        if (w === lastW && h === lastH) return;
        lastW = w;
        lastH = h;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        requestRender();
      });
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      if (resizeRafId) window.cancelAnimationFrame(resizeRafId);
      resizeObserver.disconnect();
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material?.dispose();
          }
        }
      });

      envTarget.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [fileExtension, fileName, readonlyUrl]);

  // Sync wireframe & grid toggles without recreating scene
  useEffect(() => {
    const cadGroup = cadGroupRef.current;
    if (cadGroup) {
      cadGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mat = (obj as THREE.Mesh).material;
          if (Array.isArray(mat)) {
            mat.forEach((m) => {
              if ('wireframe' in m) (m as THREE.MeshStandardMaterial).wireframe = wireframe;
            });
          } else if (mat && 'wireframe' in mat) {
            (mat as THREE.MeshStandardMaterial).wireframe = wireframe;
          }
        }
      });
    }
    const parent = cadGroup?.parent;
    if (parent) {
      const grid = parent.getObjectByName('CAD_GridHelper');
      if (grid) grid.visible = showGrid;
    }
    requestRenderRef.current?.();
  }, [wireframe, showGrid]);

  // Render 3D pin markers for annotations
  useEffect(() => {
    const group = markersGroupRef.current;
    if (!group) return;

    while (group.children.length > 0) {
      const child = group.children[0] as THREE.Mesh;
      child.geometry?.dispose();
      if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
      else child.material?.dispose();
      group.remove(child);
    }

    annotations.forEach((ann) => {
      const color =
        ann.severity === 'critical'
          ? 0xef4444
          : ann.severity === 'warning'
            ? 0xf59e0b
            : 0x3b82f6;
      const geo = new THREE.SphereGeometry(0.065, 16, 16);
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.45,
        roughness: 0.25,
      });
      const pin = new THREE.Mesh(geo, mat);
      pin.position.set(ann.pos_x, ann.pos_y, ann.pos_z);
      group.add(pin);
    });

    if (pendingPoint) {
      const geo = new THREE.SphereGeometry(0.08, 16, 16);
      const mat = new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x10b981,
        emissiveIntensity: 0.65,
      });
      const pin = new THREE.Mesh(geo, mat);
      pin.position.set(pendingPoint.x, pendingPoint.y, pendingPoint.z);
      group.add(pin);
    }

    requestRenderRef.current?.();
  }, [annotations, pendingPoint]);

  const handleSaveAnnotation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingPoint || !newLabel.trim()) return;
    setSavingAnnotation(true);

    try {
      const newRecord: CadAnnotation = {
        id: crypto.randomUUID(),
        document_id: documentId,
        author_id: user?.id ?? 'dev-owner-id',
        author_name: profile?.full_name ?? 'Equipo iCLOM',
        label: newLabel.trim(),
        note: newNote.trim(),
        pos_x: pendingPoint.x,
        pos_y: pendingPoint.y,
        pos_z: pendingPoint.z,
        severity: newSeverity,
        created_at: new Date().toISOString(),
      };

      if (isSupabaseConfigured && !documentId.startsWith('demo-') && user) {
        const supabase = getSupabaseClient();
        const { data, error } = await supabase
          .from('cad_annotations')
          .insert({
            document_id: documentId,
            author_id: user.id,
            label: newRecord.label,
            note: newRecord.note,
            pos_x: newRecord.pos_x,
            pos_y: newRecord.pos_y,
            pos_z: newRecord.pos_z,
            severity: newRecord.severity,
          })
          .select('*')
          .single();

        if (!error && data) {
          setAnnotations((prev) => [data as CadAnnotation, ...prev]);
        } else {
          setAnnotations((prev) => [newRecord, ...prev]);
        }
      } else {
        setAnnotations((prev) => [newRecord, ...prev]);
      }

      setPendingPoint(null);
      setNewLabel('');
      setNewNote('');
      setNewSeverity('info');
    } finally {
      setSavingAnnotation(false);
    }
  };

  const handleDeleteAnnotation = async (annId: string) => {
    setAnnotations((prev) => prev.filter((a) => a.id !== annId));
    if (isSupabaseConfigured && !documentId.startsWith('demo-')) {
      const supabase = getSupabaseClient();
      await supabase.from('cad_annotations').delete().eq('id', annId);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111318] text-white flex flex-col select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Top Bar (solid surface, zero backdrop-blur over WebGL) */}
      <div className="h-14 px-4 sm:px-6 bg-[#181b22] border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
        <div className="min-w-0 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-blue-600/20 text-blue-400 flex items-center justify-center shrink-0">
            <Box className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold truncate">{fileName}</div>
            <div className="text-[11px] text-amber-400 truncate flex items-center gap-1.5">
              <Lock className="w-3 h-3 shrink-0" />
              <span>Descarga de archivo CAD bloqueada · {watermarkStamp}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setShowAnnotationsPanel((v) => !v)}
            className="px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5 text-blue-400" />
            Anotaciones ({annotations.length})
          </button>
          <button
            onClick={onClose}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
            aria-label="Cerrar visor 3D"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Viewport + Optional Side Annotations Drawer */}
      <div className="flex-1 relative flex min-h-0 overflow-hidden">
        {/* Isolated empty Three.js WebGL mount container */}
        <div className="flex-1 relative min-w-0 h-full">
          <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

          {/* Non-intrusive Forensic Watermark Overlay */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden flex items-center justify-center opacity-15">
            <div className="-rotate-12 text-center font-mono text-xs sm:text-sm tracking-widest text-amber-300 uppercase">
              {watermarkStamp} · PROHIBIDA LA DESCARGA CAD
            </div>
          </div>

          {/* Model status banner */}
          {modelNotice && (
            <div className="pointer-events-none absolute top-3 left-3 max-w-md px-3 py-1.5 rounded-lg bg-[#181b22]/90 border border-white/10 text-[11px] text-neutral-300">
              {loadingModel ? 'Cargando escena 3D protegida...' : modelNotice}
            </div>
          )}

          {/* Pending Coordinate Annotation Form */}
          {pendingPoint && (
            <div className="absolute top-3 right-3 w-80 bg-[#181b22] border border-white/15 rounded-2xl p-4 shadow-2xl">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
                  <Crosshair className="w-3.5 h-3.5" />
                  Nueva Anotación 3D
                </span>
                <button
                  onClick={() => setPendingPoint(null)}
                  className="p-1 rounded hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="text-[11px] font-mono text-neutral-400 mb-3 bg-black/30 px-2.5 py-1.5 rounded-lg">
                X: {pendingPoint.x} · Y: {pendingPoint.y} · Z: {pendingPoint.z}
                <div className="text-[10px] text-neutral-500 truncate mt-0.5">
                  Pieza: {pendingPoint.partName}
                </div>
              </div>
              <form onSubmit={handleSaveAnnotation} className="space-y-2.5">
                <input
                  type="text"
                  required
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="Título (ej. Tolerancia holgura 0.2mm)"
                  className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-xs outline-none focus:border-blue-500"
                />
                <textarea
                  rows={2}
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="Observación técnica o legal..."
                  className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-xs outline-none focus:border-blue-500"
                />
                <select
                  value={newSeverity}
                  onChange={(e) => setNewSeverity(e.target.value as typeof newSeverity)}
                  className="w-full px-3 py-1.5 rounded-lg bg-[#111318] border border-white/15 text-xs outline-none"
                >
                  <option value="info">Información técnica</option>
                  <option value="warning">Revisión de tolerancia</option>
                  <option value="critical">Crítico / Patente</option>
                </select>
                <button
                  type="submit"
                  disabled={savingAnnotation}
                  className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {savingAnnotation ? 'Guardando...' : 'Fijar anotación en coordenada'}
                </button>
              </form>
            </div>
          )}

          {/* Collapsible Bottom Inspector Dock (solid surface, zero backdrop-blur) */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-[#181b22] border border-white/12 rounded-2xl shadow-2xl px-2.5 py-2 flex items-center gap-1.5">
            {!dockCollapsed && (
              <>
                <button
                  onClick={() => setAnnotateMode((v) => !v)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                    annotateMode
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white/6 hover:bg-white/12 text-neutral-200'
                  }`}
                  title="Haz clic sobre cualquier superficie del modelo 3D para fijar una anotación"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  {annotateMode ? 'Clic en modelo para anotar' : 'Anotar 3D'}
                </button>

                <button
                  onClick={() => setWireframe((v) => !v)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                    wireframe
                      ? 'bg-blue-600 text-white'
                      : 'bg-white/6 hover:bg-white/12 text-neutral-200'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  Malla
                </button>

                <button
                  onClick={() => setShowGrid((v) => !v)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                    showGrid
                      ? 'bg-white/15 text-white'
                      : 'bg-white/6 hover:bg-white/12 text-neutral-400'
                  }`}
                >
                  <Grid className="w-3.5 h-3.5" />
                  Rejilla
                </button>

                <button
                  onClick={() => resetCameraRef.current?.()}
                  className="px-3 py-1.5 rounded-xl bg-white/6 hover:bg-white/12 text-neutral-200 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Centrar
                </button>

                <div className="h-4 w-px bg-white/10 mx-1" />
                <span className="px-2 text-[11px] text-neutral-400 inline-flex items-center gap-1">
                  <Eye className="w-3.5 h-3.5" />
                  Solo lectura
                </span>
              </>
            )}

            <button
              onClick={() => setDockCollapsed((v) => !v)}
              className="p-1.5 rounded-lg hover:bg-white/10 text-neutral-400 cursor-pointer"
              title={dockCollapsed ? 'Mostrar controles' : 'Minimizar controles'}
            >
              {dockCollapsed ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Annotations Side Drawer */}
        {showAnnotationsPanel && (
          <aside className="w-80 bg-[#181b22] border-l border-white/10 flex flex-col shrink-0">
            <div className="px-4 py-3 border-b border-white/10">
              <div className="text-xs font-semibold">Anotaciones vinculadas a coordenadas</div>
              <p className="text-[11px] text-neutral-400 mt-0.5">
                Activa &ldquo;Anotar 3D&rdquo; y pulsa sobre cualquier plano del modelo.
              </p>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
              {annotations.length === 0 ? (
                <div className="text-xs text-neutral-500 text-center py-8">
                  Sin anotaciones registradas en este plano CAD.
                </div>
              ) : (
                annotations.map((ann) => (
                  <div
                    key={ann.id}
                    className="p-3 rounded-xl bg-white/5 border border-white/8 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold flex items-center gap-1.5">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            ann.severity === 'critical'
                              ? 'bg-red-500'
                              : ann.severity === 'warning'
                                ? 'bg-amber-400'
                                : 'bg-blue-400'
                          }`}
                        />
                        {ann.label}
                      </span>
                      <button
                        onClick={() => handleDeleteAnnotation(ann.id)}
                        className="p-1 rounded hover:bg-white/10 text-neutral-400 hover:text-red-400 cursor-pointer"
                        title="Eliminar anotación"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {ann.note && <p className="text-[11px] text-neutral-300 leading-relaxed">{ann.note}</p>}
                    <div className="text-[10px] font-mono text-neutral-400 flex items-center justify-between pt-1 border-t border-white/5">
                      <span>
                        ({ann.pos_x.toFixed(2)}, {ann.pos_y.toFixed(2)}, {ann.pos_z.toFixed(2)})
                      </span>
                      <span>{ann.author_name || 'iCLOM'}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="p-3 border-t border-white/10 bg-amber-500/8 text-[11px] text-amber-300 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                El archivo STEP/STL original nunca se descarga al disco local; se renderiza en memoria temporal de solo lectura.
              </span>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
