// Heart Playground, "Parts" mode: the BodyParts3D heart (CC BY-SA) with every part separate, tappable and hideable.
import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import { OrbitControls, useGLTF, Environment, Lightformer } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { GROUPS, INFO, BLUE_VESSELS, type GroupKey } from "./partsInfo";
import "../p1/heartlab.css";

type Part = { name: string; group: GroupKey; mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; dir: THREE.Vector3 };
const CLIP_MM = 74; // pulmonary veins and the IVC run on into the lungs and abdomen: trim them at this radius

function Model({ hidden, see, explode, picked, onPick, onHover }: { hidden: Set<string>; see: boolean; explode: number; picked: string | null;
  onPick: (n: string) => void; onHover: (n: string | null) => void }) {
  const { scene } = useGLTF("/models/heart-parts/heart-parts.glb", false, false); // no Draco/meshopt: the model is uncompressed, and the decoders need WebAssembly, which the site's security policy blocks
  const { root, parts } = useMemo(() => {
    const root = new THREE.Group(), s = scene.clone(true), parts: Part[] = [];
    const groupOf = (name: string): GroupKey => (/atrium|ventricle$/i.test(name) ? "chamber" : /septum/i.test(name) ? "septum" : /valve/i.test(name) ? "valve"
      : /coronary sinus|cardiac vein/i.test(name) ? "vein" : /coronary|LAD|Circumflex|Marginal|PDA/.test(name) ? "coronary" : "vessel");
    s.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh) return;
      const name = (m.name || m.parent?.name || "").replace(/_/g, " ").trim(), group = groupOf(name);
      const base = group === "vessel" && BLUE_VESSELS.includes(name) ? "#4a6cc0" : GROUPS.find((g) => g.key === group)!.color;
      const mat = new THREE.MeshStandardMaterial({ color: base, roughness: group === "valve" ? 0.7 : 0.45, side: THREE.DoubleSide, transparent: true });
      if (group === "vessel") mat.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vObj;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvObj = position;");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vObj;").replace("void main() {", `void main() {\n if (length(vObj) > ${CLIP_MM.toFixed(1)}) discard;`);
      };
      m.material = mat; m.geometry.computeBoundingBox();
      const c = m.geometry.boundingBox!.getCenter(new THREE.Vector3());
      parts.push({ name, group, mesh: m, mat, dir: c.lengthSq() > 1 ? c.clone().normalize() : new THREE.Vector3(0, 1, 0) });
    });
    s.scale.set(-1 / 48, 1 / 48, 1 / 48);   // mm -> scene units, mirrored so the front view shows the apex to the viewer's right
    root.add(s); return { root, parts };
  }, [scene]);
  useFrame((_, dt) => {
    for (const p of parts) {
      const on = !hidden.has(p.group), wall = p.group === "chamber" || p.group === "septum";
      p.mesh.visible = on;
      const targetOpacity = see && wall ? 0.22 : 1;
      p.mat.opacity += (targetOpacity - p.mat.opacity) * Math.min(1, dt * 6); p.mat.depthWrite = p.mat.opacity > 0.9;
      p.mat.emissive.set(picked === p.name ? "#5a1010" : "#000000");
      const target = p.dir.clone().multiplyScalar(explode * 26);
      p.mesh.position.lerp(target, Math.min(1, dt * 5));
    }
  });
  // first hit that is visible, skipping see-through walls so the parts behind them can be tapped
  const nameOf = (e: ThreeEvent<PointerEvent | MouseEvent>) => {
    for (const h of e.intersections) { const p = parts.find((q) => q.mesh === h.object);
      if (p && p.mesh.visible && !(see && (p.group === "chamber" || p.group === "septum"))) return p.name; }
    const p = parts.find((q) => q.mesh === e.intersections.find((h) => h.object.visible)?.object); return p?.name ?? null;
  };
  return <primitive object={root} onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); const n = nameOf(e); if (n) onPick(n); }}
    onPointerMove={(e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); onHover(nameOf(e)); }} onPointerOut={() => onHover(null)} />;
}

export default function PartsHeart() {
  const [hidden, setHidden] = useState<Set<string>>(new Set()), [see, setSee] = useState(false), [explode, setExplode] = useState(0);
  const [picked, setPicked] = useState<string | null>(null), [hover, setHover] = useState<string | null>(null), [view, setView] = useState(0);
  const controls = useRef<any>(null);
  const toggle = (k: string) => setHidden((h) => { const n = new Set(h); n.has(k) ? n.delete(k) : n.add(k); return n; });
  const zoomBy = (f: number) => { const c = controls.current; if (!c) return; const off = c.object.position.clone().sub(c.target).multiplyScalar(f); off.setLength(Math.min(16, Math.max(3, off.length()))); c.object.position.copy(c.target).add(off); c.update(); };
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = box.current!; const w = (e: WheelEvent) => { e.stopPropagation(); if (e.ctrlKey) { e.preventDefault(); zoomBy(Math.exp(e.deltaY * 0.01)); } };
    el.addEventListener("wheel", w, { capture: true, passive: false }); return () => el.removeEventListener("wheel", w, { capture: true } as any); }, []);
  return (
    <div className="hl" ref={box}>
      <Canvas key={view} dpr={[1, 2]} camera={{ position: [0, 0.3, 9.2], fov: 32 }} gl={{ antialias: true }}>
        <color attach="background" args={["#fffdfb"]} />
        <hemisphereLight args={["#fff4ee", "#6a5a58", 1]} /><directionalLight position={[2.5, 3, 4]} intensity={2} /><directionalLight position={[-3, 1, -3]} intensity={0.9} />
        <Environment resolution={64}><Lightformer intensity={2} position={[0, 3, 4]} scale={[6, 2, 1]} /></Environment>
        <Suspense fallback={null}><Model hidden={hidden} see={see} explode={explode} picked={picked} onPick={setPicked} onHover={setHover} /></Suspense>
        <OrbitControls ref={controls} makeDefault enablePan minDistance={3} maxDistance={16} />
      </Canvas>
      <div className="hl-top"><div className="hl-seg pp-groups" role="group" aria-label="Show parts">
        {GROUPS.map((g) => <button key={g.key} aria-pressed={!hidden.has(g.key)} onClick={() => toggle(g.key)}><i style={{ background: g.color }} />{g.label}</button>)}
      </div><div className="hl-seg"><button onClick={() => { setView((v) => v + 1); setPicked(null); }}>Reset</button></div></div>
      <div className="hl-zoom" role="group" aria-label="Zoom"><button aria-label="Zoom in" onClick={() => zoomBy(0.8)}>+</button><button aria-label="Zoom out" onClick={() => zoomBy(1.25)}>−</button></div>
      {hover && !picked && <p className="hl-hover">{hover} · tap to read</p>}
      {picked && <div className="hl-card" role="dialog" aria-label={picked}><b>{picked}</b><p>{INFO[picked] ?? ""}</p>
        <button onClick={() => setPicked(null)}>Close</button> <button onClick={() => { const g = GROUPS.find((x) => x.key === groupOfName(picked)); if (g) toggle(g.key); setPicked(null); }}>Hide this group</button></div>}
      <div className="hl-bottom">
        <label className="hl-slider"><span>Together</span><input type="range" min={0} max={1} step={0.01} value={explode} onChange={(e) => setExplode(+e.target.value)} aria-label="Pull the parts apart" /><span>Apart</span></label>
        <button className={`hl-main${see ? " on" : ""}`} aria-pressed={see} onClick={() => setSee((v) => !v)}>{see ? "Solid walls" : "See through the walls"}</button>
      </div>
      <p className="hl-credit">Model: BodyParts3D, DBCLS, CC BY-SA 2.1 JP</p>
    </div>
  );
}
const groupOfName = (n: string) => (/atrium|ventricle$/i.test(n) ? "chamber" : /septum/i.test(n) ? "septum" : /valve/i.test(n) ? "valve" : /coronary sinus|cardiac vein/i.test(n) ? "vein" : /coronary|LAD|Circumflex|Marginal|PDA/.test(n) ? "coronary" : "vessel");
