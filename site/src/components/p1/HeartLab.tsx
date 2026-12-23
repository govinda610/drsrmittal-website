// 3D heart lab: real anatomical model (Mesh-Magnet, CC BY 4.0) + RCA overlay, infarct territory, labels, part picking,
// pen-drawing <-> anatomy look, and a short-axis slice drawn in Dr. Mittal's pen style.
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { OrbitControls, useGLTF, Environment, Lightformer } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import P from "./heartPoints.json";
import "./heartlab.css";
import { cutAt, drawSlice } from "./sliceDraw";
import { simulate, minutesAt, fmt, type Phase, type Sim } from "./rviTimeline";
import { complexPath } from "../lesson/figs/complex";
import { TOUR_RVI, VIEWS, uFor } from "./tourRvi";
import { createPortal } from "react-dom";

type V3 = [number, number, number];
const pt = (k: keyof typeof P, lift = 0.022): THREE.Vector3 => {
  const r = (P as any)[k] as { p: V3; n: V3 };
  return new THREE.Vector3(...r.p).addScaledVector(new THREE.Vector3(...r.n).normalize(), lift);
};
const INK = "#15161a", PAPER = "#fffdfb", RED = "#d1122b";
const calm = () => typeof document !== "undefined" && document.documentElement.dataset.calm === "1";

export const PARTS: { key: string; at: keyof typeof P; name: string; text: string }[] = [
  { key: "RA", at: "RA", name: "Right atrium", text: "Receives blood from the body. In RV infarction a strong atrial kick helps fill the stiff right ventricle; when the RA branch is also blocked, the pressure falls further." },
  { key: "RV", at: "RV", name: "Right ventricle", text: "A thin crescent wrapped around the left ventricle. Fed mainly by the right coronary artery. When it fails, too little blood reaches the left side and the pressure falls." },
  { key: "LV", at: "LV", name: "Left ventricle", text: "Thick-walled and usually healthy in isolated RV infarction. Its septal contraction helps to push blood through the failing right ventricle." },
  { key: "Ao", at: "Aorta", name: "Aorta", text: "The right coronary artery arises just above the aortic valve, from the right coronary sinus." },
  { key: "PT", at: "PT", name: "Pulmonary trunk", text: "Carries the right ventricle's output to the lungs. A failing right ventricle cannot raise pressure here; the lungs stay clear." },
  { key: "LAA", at: "LAA", name: "Left atrial appendage", text: "Part of the left atrium. The left-sided filling pressure is often normal or low in RV infarction: a clue at the bedside." },
  { key: "apex", at: "apex", name: "Apex", text: "Formed by the left ventricle. The left anterior descending artery wraps around it." },
];

/** Infarct territory: RV free wall + inferior wall, as a smooth per-vertex mask (0..1) in normalised heart space. */
const INFARCT_CENTRES = (["RV", "rv_c1", "rv_c2", "acute", "inf", "pda1", "pda2"] as const).map((k) => pt(k, 0));
function maskAt(v: THREE.Vector3) {
  let m = 0; for (const c of INFARCT_CENTRES) m = Math.max(m, 1 - THREE.MathUtils.smoothstep(v.distanceTo(c), 0.12, 0.42));
  return m;
}

type Look = { ink: { value: number }; infarct: { value: number }; pulse: { value: number }; dilate: { value: number }; beatOut: { value: number }; clip: THREE.Plane[] };
const apexwardOf = (h: number) => Math.min(1, Math.max(0, (0.3 - h) / 1.15));
let TRIS = new Float32Array(0); // triangle corners in normalised heart space (x,y,z * 3 per triangle), for the slice contour

function HeartMesh({ look, onPick, onHover, onReady }: { look: Look; onPick: (k: string) => void; onHover: (k: string | null) => void; onReady: () => void }) {
  const { scene } = useGLTF("/models/heart/heart.gltf", false, false); // uncompressed model: no Draco/meshopt decoders (they need WebAssembly, blocked by our CSP)
  const group = useMemo(() => {
    const s = scene.clone(true), box = new THREE.Box3().setFromObject(s), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const g = new THREE.Group(); s.position.sub(c); g.add(s); g.scale.setScalar(2.4 / size.y); g.updateMatrixWorld(true);
    const meshes: THREE.Mesh[] = []; s.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
    const outlines: THREE.Mesh[] = [];
    meshes.forEach((mesh) => {
      const geo = mesh.geometry.clone(), pos = geo.attributes.position, mask = new Float32Array(pos.count), v = new THREE.Vector3();
      const world = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld); mask[i] = maskAt(v); v.toArray(world, i * 3); }
      const idx = geo.index ? Array.from(geo.index.array) : [...Array(pos.count).keys()];
      TRIS = new Float32Array(idx.length * 3); idx.forEach((k, j) => TRIS.set(world.subarray(k * 3, k * 3 + 3), j * 3));
      geo.setAttribute("aInfarct", new THREE.BufferAttribute(mask, 1)); mesh.geometry = geo;
      const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
      mat.roughness = 0.55; mat.metalness = 0; mat.clippingPlanes = look.clip; mat.clipShadows = true;
      const unit = 1 / mesh.matrixWorld.getMaxScaleOnAxis(); // one normalised heart unit, in the mesh's own units
      mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, { uInk: look.ink, uInfarct: look.infarct, uPulse: look.pulse, uDilate: look.dilate, uBeatOut: look.beatOut });
        // the infarcted territory bulges out (dilatation) and stops squeezing with each beat (akinesis)
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aInfarct; varying float vInf; uniform float uDilate, uBeatOut;")
          .replace("#include <begin_vertex>", `#include <begin_vertex>\nvInf = aInfarct;\ntransformed += normal * aInfarct * (uDilate * ${(0.035 * unit).toFixed(6)} + uBeatOut * ${(1.0 * unit).toFixed(6)});`);
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uInk, uInfarct, uPulse; varying float vInf;")
          .replace("#include <map_fragment>", `#include <map_fragment>
            float inf = vInf * uInfarct;
            vec3 dusky = vec3(0.34, 0.12, 0.2) * (0.85 + 0.15 * uPulse);
            diffuseColor.rgb = mix(diffuseColor.rgb, dusky, inf * 0.85);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.992, 0.984), uInk);`)
          .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(0.82) * uInk;");
      };
      mesh.material = mat; mesh.castShadow = false;
      // stencil pair: counts how many surfaces lie in front of the cut, so the cap fills exactly the cut face
      for (const [side, op] of [[THREE.BackSide, THREE.IncrementWrapStencilOp], [THREE.FrontSide, THREE.DecrementWrapStencilOp]] as const) {
        const sm = new THREE.MeshBasicMaterial({ side, colorWrite: false, depthWrite: false, depthTest: false, clippingPlanes: look.clip,
          stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc, stencilFail: op, stencilZFail: op, stencilZPass: op });
        const st = new THREE.Mesh(geo, sm); st.position.copy(mesh.position); st.quaternion.copy(mesh.quaternion); st.scale.copy(mesh.scale);
        st.renderOrder = 1; st.raycast = () => {}; st.userData.stencil = true; mesh.parent!.add(st);
      }
      // pen outline: inverted hull, thickness in world units regardless of the model's internal scale
      const thick = 0.016 / mesh.matrixWorld.getMaxScaleOnAxis();
      const om = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide, transparent: true, clippingPlanes: look.clip });
      om.onBeforeCompile = (sh) => {
        sh.uniforms.uInk = look.ink;
        sh.vertexShader = sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>\ntransformed += normal * ${thick.toFixed(5)};`);
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uInk;")
          .replace("vec4 diffuseColor = vec4( diffuse, opacity );", "vec4 diffuseColor = vec4( diffuse, opacity * uInk );");
      };
      const ol = new THREE.Mesh(geo, om); ol.position.copy(mesh.position); ol.quaternion.copy(mesh.quaternion); ol.scale.copy(mesh.scale);
      ol.raycast = () => {}; mesh.parent!.add(ol); outlines.push(ol);
    });
    g.userData.outlines = outlines;
    return g;
  }, [scene, look]);
  useEffect(() => { onReady(); }, [group, onReady]);
  const pickPart = (e: ThreeEvent<PointerEvent | MouseEvent>) => {
    const local = e.point.clone(); let best = PARTS[0], d = 1e9;
    for (const p of PARTS) { const dd = local.distanceTo(pt(p.at, 0)); if (dd < d) { d = dd; best = p; } }
    return best.key;
  };
  return (
    <primitive object={group}
      onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onPick(pickPart(e)); }}
      onPointerMove={(e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); onHover(pickPart(e)); }}
      onPointerOut={() => onHover(null)} />
  );
}

const tube = (keys: (keyof typeof P)[], r: number, lift = 0.026) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(keys.map((k) => pt(k, lift)), false, "centripetal"), 120, r, 10, false);

function Arteries({ occluded, ink, clip }: { occluded: boolean; ink: number; clip: THREE.Plane[] }) {
  const geo = useMemo(() => ({
    prox: tube(["rca0", "rca1"], 0.036),
    dist: tube(["rca1", "rca2", "g1", "g2", "g3", "g4", "g5", "g6", "pda0", "pda1", "pda2", "pda3"], 0.034),
    acute: tube(["g2", "acute"], 0.018),
  }), []);
  const proxM = useRef<THREE.MeshStandardMaterial>(null!), distM = useRef<THREE.MeshStandardMaterial[]>([]);
  const red = new THREE.Color("#ff3a2e"), dead = new THREE.Color("#3d3438"), ink3 = new THREE.Color(INK), tmp = new THREE.Color();
  useFrame(() => {
    proxM.current.color.copy(red).lerp(ink3, ink);
    distM.current.forEach((m) => { if (!m) return; tmp.copy(occluded ? dead : red).lerp(ink3, ink); m.color.lerp(tmp, 0.08); });
  });
  const mat = (i: number) => <meshStandardMaterial ref={(m) => { if (m) distM.current[i] = m; }} color={RED} emissive="#5a0000" roughness={0.3} clippingPlanes={clip} />;
  const o = pt("rca1", 0.05);
  return (
    <group>
      <mesh geometry={geo.prox}><meshStandardMaterial ref={proxM} color={RED} emissive="#5a0000" roughness={0.3} clippingPlanes={clip} /></mesh>
      <mesh geometry={geo.dist}>{mat(0)}</mesh><mesh geometry={geo.acute}>{mat(1)}</mesh>
      {occluded && <mesh position={o}><sphereGeometry args={[0.055, 24, 16]} /><meshBasicMaterial color={INK} clippingPlanes={clip} /></mesh>}
    </group>
  );
}

function Slice({ h, occluded }: { h: number; occluded: boolean }) {
  const canvas = useMemo(() => Object.assign(document.createElement("canvas"), { width: 1024, height: 1024 }), []);
  const tex = useMemo(() => { const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }, [canvas]);
  const cut = useMemo(() => cutAt(TRIS, h), [h]);
  useEffect(() => { if (cut) { drawSlice(canvas, cut, occluded, apexwardOf(h)); tex.needsUpdate = true; } }, [cut, occluded, canvas, tex, h]);
  if (!cut) return null;
  return (
    <mesh position={[cut.cx, h, cut.cz]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}
      onAfterRender={(gl) => gl.clearStencil()}>
      <planeGeometry args={[cut.S, cut.S]} />
      <meshBasicMaterial map={tex} toneMapped={false} side={THREE.DoubleSide}
        stencilWrite stencilRef={0} stencilFunc={THREE.NotEqualStencilFunc}
        stencilFail={THREE.ReplaceStencilOp} stencilZFail={THREE.ReplaceStencilOp} stencilZPass={THREE.ReplaceStencilOp} />
    </mesh>
  );
}

function CameraRig({ slice, timeline, view }: { slice: boolean; timeline: boolean; view: [number, number, number] | null }) {
  // Glides the camera to a set view when the slice, timeline or tour view changes. It must never fight the reader:
  // any drag cancels the glide, and nothing runs on first mount (the camera already starts at the front view).
  // (Before: the first glide could never finish while auto-rotate nudged the camera, so it pulled every drag back.)
  const { camera, controls } = useThree() as any; const goal = useRef<THREE.Vector3 | null>(null), mounted = useRef(false);
  useEffect(() => {
    if (!mounted.current) { mounted.current = true; return; }
    goal.current = slice ? new THREE.Vector3(0.48, 4.3, 4.1) : view ? new THREE.Vector3(...view) : timeline ? new THREE.Vector3(0, 0.2, 7.3) : new THREE.Vector3(0, 0.2, 6.4);
  }, [slice, timeline, view]);
  useEffect(() => {
    if (!controls) return; const stop = () => { goal.current = null; };
    controls.addEventListener("start", stop); return () => controls.removeEventListener("start", stop);
  }, [controls]);
  useFrame(() => { if (!goal.current) return; camera.position.lerp(goal.current, 0.08); controls?.update?.();
    if (camera.position.distanceTo(goal.current) < 0.02) goal.current = null; });
  return null;
}

/** Labels are plain DOM (no extra React roots): projected to screen each frame, faded when on the far side. */
const ANCHORS: { key: string; at: keyof typeof P; lift: number }[] = [...PARTS.map((p) => ({ key: p.key, at: p.at, lift: 0.18 })), { key: "O", at: "rca1", lift: 0.05 }];
function Tags({ tags, group, cutY }: { tags: React.MutableRefObject<Record<string, HTMLElement | null>>; group: React.RefObject<THREE.Group>; cutY: number | null }) {
  const { camera, size } = useThree(); const v = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Vector3();
  useFrame(() => {
    const g = group.current; if (!g) return;
    for (const a of ANCHORS) {
      const el = tags.current[a.key]; if (!el) continue;
      const r = (P as any)[a.at] as { p: V3; n: V3 };
      v.copy(pt(a.at, a.lift)).applyMatrix4(g.matrixWorld);
      n.set(...r.n).transformDirection(g.matrixWorld); c.copy(camera.position).sub(v).normalize();
      const removed = cutY !== null && r.p[1] > cutY;
      const facing = removed ? 0 : THREE.MathUtils.smoothstep(n.dot(c), -0.15, 0.25);
      v.project(camera);
      el.style.transform = `translate(-50%,-50%) translate(${((v.x + 1) / 2) * size.width}px,${((1 - v.y) / 2) * size.height}px)`;
      el.style.opacity = String(facing);
    }
  });
  return null;
}

function Scene(props: { inkTarget: number; occluded: boolean; sim: Sim; slice: boolean; sliceH: number; view: [number, number, number] | null; touring: boolean;
  tags: React.MutableRefObject<Record<string, HTMLElement | null>>; onReady: () => void; onPick: (k: string) => void; onHover: (k: string | null) => void }) {
  const look = useMemo<Look>(() => ({ ink: { value: props.inkTarget }, infarct: { value: 0 }, pulse: { value: 0 }, dilate: { value: 0 }, beatOut: { value: 0 }, clip: [] }), []);
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), []);
  const beat = useRef<THREE.Group>(null!), [ink, setInk] = useState(props.inkTarget), phase = useRef(0);
  const { gl } = useThree();
  useEffect(() => { gl.localClippingEnabled = true; }, [gl]);
  useEffect(() => { look.clip.length = 0; if (props.slice) { plane.constant = props.sliceH; look.clip.push(plane); } }, [props.slice, props.sliceH, look, plane]);
  useFrame(({ clock }, dt) => {
    const k = Math.min(1, dt * 3.2);
    look.ink.value += (props.inkTarget - look.ink.value) * k; look.infarct.value += (props.sim.infarct - look.infarct.value) * k; look.dilate.value += (props.sim.dilate - look.dilate.value) * k;
    look.pulse.value = 0.5 + 0.5 * Math.sin(clock.elapsedTime * 4);
    if (Math.abs(look.ink.value - ink) > 0.02) setInk(look.ink.value);
    const out = (beat.current?.children[0]?.userData?.outlines ?? []) as THREE.Mesh[]; out.forEach((o) => (o.visible = look.ink.value > 0.02));
    beat.current.position.y += ((props.sim.events.length > 0 && !props.slice ? (props.touring ? 0.3 : 0.62) : 0) - beat.current.position.y) * k;
    if (!calm()) { phase.current = (phase.current + dt * props.sim.bpm / 60) % 1; const ph = phase.current;
      const squeeze = 0.03 * Math.exp(-((ph - 0.12) ** 2) / 0.003) + 0.015 * Math.exp(-((ph - 0.3) ** 2) / 0.006);
      beat.current.scale.setScalar(1 - squeeze); look.beatOut.value = squeeze * props.sim.motionLoss * 1.1; }
  });
  return (
    <>
      <color attach="background" args={[PAPER]} />
      <hemisphereLight args={["#fff4ee", "#7a5a55", 0.9]} />
      <directionalLight position={[2.5, 3, 4]} intensity={2.2} /><directionalLight position={[-3, 1, -2]} intensity={0.8} color="#ffd9d0" />
      <Environment resolution={64}><Lightformer intensity={2} position={[0, 3, 4]} scale={[6, 2, 1]} /><Lightformer intensity={0.8} position={[-4, 0, 1]} scale={[2, 4, 1]} /></Environment>
      <CameraRig slice={props.slice} timeline={props.sim.events.length > 0} view={props.view} />
      <Tags tags={props.tags} group={beat} cutY={props.slice ? props.sliceH : null} />
      <group ref={beat}>
        <HeartMesh look={look} onPick={props.onPick} onHover={props.onHover} onReady={props.onReady} />
        <Arteries occluded={props.occluded} ink={ink} clip={look.clip} />
        {props.slice && <Slice h={props.sliceH} occluded={props.sim.infarct > 0.25} />}
      </group>
    </>
  );
}

const LEVEL = (h: number) => { const a = apexwardOf(h); return a < 0.22 ? "base: mitral valve level" : a < 0.8 ? "middle: papillary muscle level" : "apex"; };
function SlicePanel({ ready, slice, h, occluded, onSlice }: { ready: boolean; slice: boolean; h: number; occluded: boolean; onSlice: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const c = ref.current, cut = ready && slice ? cutAt(TRIS, h) : null; if (c && cut) drawSlice(c, cut, occluded, apexwardOf(h), true); }, [ready, slice, h, occluded]);
  if (!slice) return (
    <div className="sp sp-empty"><p className="sp-k">The cut face</p>
      <p>Cut across the ventricles to see the inside: walls, cavities, papillary muscles and the arteries, labelled.</p>
      <button className="sp-go" onClick={onSlice}>Cut the heart</button></div>);
  return (
    <figure className="sp"><canvas ref={ref} width={1024} height={1024} role="img"
      aria-label={`Short-axis slice at the ${LEVEL(h)}${occluded ? ", with the right ventricle and inferior wall infarcted" : ""}`} />
      <figcaption><b>Short-axis slice · {LEVEL(h)}</b> Seen from below, as on an echo. Move the slider under the heart to travel from base to apex.</figcaption></figure>);
}

export default function HeartLab() {
  const [mode, setMode] = useState<"pen" | "anatomy">("anatomy"), [phase, setPhase] = useState<Phase>("healthy");
  // the course of events after the block (or after reopening), on a scrubbable clock
  const [u, setU] = useState(0), [playing, setPlaying] = useState(false), [blockedFor, setBlockedFor] = useState(0);
  const occluded = phase === "blocked", tNow = minutesAt(u, phase === "reopened" ? 14 * 1440 : 24 * 60);
  const sim = useMemo(() => simulate(phase, tNow, blockedFor), [phase, tNow, blockedFor]);
  useEffect(() => { if (!playing) return;
    const id = setInterval(() => setU((v) => { const n = Math.min(1, v + 0.0025); if (n >= 1) setPlaying(false); return n; }), 100);
    return () => clearInterval(id); }, [playing]);
  const block = () => { setPhase("blocked"); setU(0); setPlaying(!calm()); };
  const reopen = () => { setBlockedFor(tNow); setPhase("reopened"); setU(0); setPlaying(!calm()); };
  const healthy = () => { setPhase("healthy"); setU(0); setPlaying(false); };
  const [labels, setLabels] = useState(true), [slice, setSlice] = useState(false), [sliceH, setSliceH] = useState(-0.15);
  const [picked, setPicked] = useState<string | null>(null), [hover, setHover] = useState<string | null>(null), [view, setView] = useState(0);
  // "Explain it to me": narrated tour (browser voice + captions); each step drives the same controls a reader uses
  const [tour, setTour] = useState(-1), [tourPaused, setTourPaused] = useState(false), [voice, setVoice] = useState(true);
  const [tourView, setTourView] = useState<[number, number, number] | null>(null), [pointKey, setPointKey] = useState<string | null>(null);
  const pointer = useRef<HTMLDivElement>(null), tNowRef = useRef(0); tNowRef.current = tNow;
  const stopTour = () => { setTour(-1); setTourPaused(false); setPointKey(null); setTourView(null); if ("speechSynthesis" in window) speechSynthesis.cancel(); };
  useEffect(() => {
    if (tour < 0) return; const st = TOUR_RVI[tour]; if (!st) { stopTour(); return; }
    setLabels(true); setPicked(null);
    if (st.act === "healthy") healthy();
    if (st.act === "block") { setPhase("blocked"); setPlaying(false); }
    if (st.act === "reopen") { setBlockedFor(tNowRef.current); setPhase("reopened"); setPlaying(false); }
    if (st.minutes !== undefined) { const reopened = st.act === "reopen" || (st.act === undefined && phase === "reopened"); setU(uFor(st.minutes, reopened ? 14 * 1440 : 24 * 60)); }
    if (st.slice === false) setSlice(false); else if (typeof st.slice === "number") { setSlice(true); setSliceH(st.slice); }
    if (st.view) setTourView(st.view === "front" ? null : VIEWS[st.view]);
    setPointKey(st.point ?? null);
  }, [tour]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // speak the step, then move on (timer fallback when the voice is off or missing)
    if (tour < 0 || tourPaused) return; const st = TOUR_RVI[tour]; if (!st) return;
    let done = false, timer = 0; const next = () => { if (done) return; done = true; timer = window.setTimeout(() => setTour((t) => t + 1), 700); };
    const synth = "speechSynthesis" in window ? speechSynthesis : null;
    if (voice && synth) {
      synth.cancel(); const u = new SpeechSynthesisUtterance(st.say), vs = synth.getVoices();
      u.voice = vs.find((v) => v.lang === "en-IN") ?? vs.find((v) => v.lang === "en-GB") ?? vs.find((v) => v.lang.startsWith("en")) ?? null;
      u.rate = 0.95; u.onend = next; u.onerror = next; synth.speak(u);
      timer = window.setTimeout(next, 1500 + st.say.split(" ").length * 520);   // safety net if onend never fires
    } else timer = window.setTimeout(next, 1200 + st.say.split(" ").length * 380);
    return () => { done = true; clearTimeout(timer); synth?.cancel(); };
  }, [tour, tourPaused, voice]);
  useEffect(() => { // the pointer glides to the label being talked about
    if (tour < 0) return; const id = setInterval(() => {
      const el = pointKey ? tags.current[pointKey] : null, p = pointer.current, b = box.current; if (!p || !b) return;
      if (!el || +el.style.opacity < 0.2) { p.style.opacity = "0"; return; }
      const r = el.getBoundingClientRect(), br = b.getBoundingClientRect();
      p.style.opacity = "1"; p.style.transform = `translate(${r.left - br.left + r.width / 2 - 6}px, ${r.top - br.top + r.height - 2}px)`; // arrow tip touches the label
    }, 60); return () => clearInterval(id); }, [tour, pointKey]);
  // mount the WebGL canvas only when the lab is near the screen (saves memory on phones, Safari especially)
  const box = useRef<HTMLDivElement>(null), [near, setNear] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: "1600px 0px" });
    io.observe(box.current!); return () => io.disconnect();
  }, []);
  const part = PARTS.find((p) => p.key === picked);
  const tags = useRef<Record<string, HTMLElement | null>>({});
  const [ready, setReady] = useState(false), onReady = useMemo(() => () => setReady(true), []);
  const [touched, setTouched] = useState(false), controls = useRef<any>(null);
  const [panelEl, setPanelEl] = useState<HTMLElement | null>(null);
  useEffect(() => { setPanelEl(document.getElementById("slice-panel")); }, []);
  useEffect(() => { const f = () => block(); addEventListener("heart:occlude", f); return () => removeEventListener("heart:occlude", f); }, []);
  const zoomBy = (f: number) => { const c = controls.current; if (!c) return; setTouched(true);
    const off = c.object.position.clone().sub(c.target).multiplyScalar(f); off.setLength(Math.min(10, Math.max(3.2, off.length())));
    c.object.position.copy(c.target).add(off); c.update(); };
  // the wheel scrolls the page; only a pinch (ctrl+wheel in Chrome, gesture events in Safari) zooms the heart
  useEffect(() => {
    const el = box.current!; let last = 1;
    // Plain wheel: let it bubble to the page's smooth scroll untouched, and keep OrbitControls from zooming (or
    // preventDefault-ing) it. Blocking it here made scrolling stick whenever the cursor was over the heart.
    const wheel = (e: WheelEvent) => {
      const c = controls.current; if (c) c.enableZoom = false;
      if (e.ctrlKey) { e.preventDefault(); e.stopPropagation(); zoomBy(Math.exp(e.deltaY * 0.01)); } };
    const touch = () => { const c = controls.current; if (c) c.enableZoom = true; }; // two-finger pinch on touch screens
    el.addEventListener("pointerdown", touch, { capture: true });
    const gs = (e: any) => { e.preventDefault(); last = 1; }, gc = (e: any) => { e.preventDefault(); zoomBy(last / e.scale); last = e.scale; };
    el.addEventListener("wheel", wheel, { capture: true, passive: false });
    el.addEventListener("gesturestart", gs); el.addEventListener("gesturechange", gc);
    return () => { el.removeEventListener("pointerdown", touch, { capture: true } as any); el.removeEventListener("wheel", wheel, { capture: true } as any); el.removeEventListener("gesturestart", gs); el.removeEventListener("gesturechange", gc); };
  }, []);
  return (
    <div className={`hl${tour >= 0 ? " touring" : ""}`} ref={box} onPointerLeave={() => setHover(null)}>
      {near && <Canvas key={view} dpr={[1, 2]} camera={{ position: [0, 0.2, 6.4], fov: 32 }} gl={{ antialias: true, stencil: true }}
        onCreated={({ gl }) => gl.domElement.addEventListener("webglcontextlost", (e) => e.preventDefault())}>
        <Suspense fallback={null}>
          <Scene inkTarget={mode === "pen" ? 1 : 0} occluded={occluded} sim={sim} tags={tags} slice={slice} sliceH={sliceH} view={tourView} touring={tour >= 0}
            onReady={onReady} onPick={(k) => setPicked(k)} onHover={setHover} />
        </Suspense>
        <OrbitControls ref={controls} makeDefault enablePan enableZoom minDistance={3.2} maxDistance={10} rotateSpeed={0.8}
          onStart={() => setTouched(true)} autoRotate={!calm() && !touched && !picked && !hover} autoRotateSpeed={0.6} />
      </Canvas>}
      {!ready && <p className="hl-load" role="status">Loading the heart…</p>}
      <div className="hl-tags" aria-hidden="true">
        {labels && PARTS.map((p) => <span key={p.key} ref={(el) => { tags.current[p.key] = el; }} className="hl-label" style={{ opacity: 0 }}>{p.name}</span>)}
        {occluded && <span ref={(el) => { tags.current.O = el; }} className="hl-o" style={{ opacity: 0 }}>O</span>}
      </div>
      <div className="hl-top">
        <div className="hl-seg" role="group" aria-label="Look">
          <button aria-pressed={mode === "pen"} onClick={() => setMode("pen")}>Pen</button>
          <button aria-pressed={mode === "anatomy"} onClick={() => setMode("anatomy")}>Anatomy</button>
        </div>
        <div className="hl-seg" role="group" aria-label="Show">
          <button aria-pressed={labels} onClick={() => setLabels((v) => !v)}>Labels</button>
          <button aria-pressed={slice} onClick={() => setSlice((v) => !v)}>Slice</button>
          <button onClick={() => { setView((v) => v + 1); setPicked(null); }}>Reset</button>
        </div>
      </div>
      {phase !== "healthy" && <div className="hl-time" role="group" aria-label="What happens over time">
        <div className="hl-time-main"><div className="hl-time-top">
          <button onClick={() => { if (u >= 1) setU(0); setPlaying((p) => !p); }} aria-label={playing ? "Pause" : "Play"}>{playing ? "❚❚" : "▶"}</button>
          <b>{fmt(tNow)} {phase === "blocked" ? "after the block" : "after reopening"}</b>
        </div>
        <input type="range" min={0} max={1} step={0.001} value={u} onChange={(e) => { setPlaying(false); setU(+e.target.value); }} aria-label="Time" />
        <ol className="hl-ev">{sim.events.slice(-2).map((e, i, a) => <li key={e.at} className={i === a.length - 1 ? "now" : undefined}>{e.text}</li>)}</ol>
        </div><div className="hl-vit">
          <span>Pulse <b>{Math.round(sim.bpm)}</b>/min</span>
          <span>Blood pressure <b className={sim.bp < 0.75 ? "bad" : undefined}>{sim.bp > 0.9 ? "normal" : sim.bp > 0.75 ? (phase === "reopened" ? "recovering" : "falling") : "low"}</b></span>
          <span>Neck veins <b className={sim.raP > 0.55 ? "bad" : undefined}>{sim.raP > 0.55 ? "raised" : "normal"}</b></span>
          <svg viewBox="0 0 300 70" aria-label={`ECG: ST ${sim.stIII > 0.5 ? "elevated" : "normal"} in III, ${sim.stV4R > 0.5 ? "elevated" : "normal"} in V4R`}>
            <text x="2" y="14" fontSize="11" fontFamily="Martian Mono, monospace">III</text><text x="152" y="14" fontSize="11" fontFamily="Martian Mono, monospace">V4R</text>
            <path d={complexPath(6, 46, 2.2, sim.stIII)} fill="none" stroke={sim.stIII > 0.5 ? RED : INK} strokeWidth="2" />
            <path d={complexPath(156, 46, 2.2, sim.stV4R)} fill="none" stroke={sim.stV4R > 0.5 ? RED : INK} strokeWidth="2" />
          </svg>
          <p className="hl-schem">Order of events from the lesson; timing illustrative</p>
        </div>
      </div>}
      {tour < 0 && <button className="hl-tour" onClick={() => { setTourPaused(false); setTour(0); }}>▶ Explain it to me</button>}
      {tour >= 0 && <div className="hl-pointer" ref={pointer} aria-hidden="true"><svg viewBox="0 0 40 40"><path d="M4 3 L4 31 L11.5 24 L16.5 35.5 L22 33 L17 21.5 L27 21.5 Z" fill="#d1122b" stroke="#15161a" strokeWidth="2" strokeLinejoin="round" /></svg></div>}
      {tour >= 0 && <div className="hl-cap" role="status" aria-live="polite">
        <p>{TOUR_RVI[Math.min(tour, TOUR_RVI.length - 1)].say}</p>
        <div className="hl-cap-ctl">
          <span className="mono">{Math.min(tour + 1, TOUR_RVI.length)} / {TOUR_RVI.length}</span>
          <button onClick={() => setTourPaused((p) => !p)}>{tourPaused ? "▶ Resume" : "❚❚ Pause"}</button>
          <button onClick={() => setTour((t) => Math.max(0, t - 1))} disabled={tour === 0}>← Back</button>
          <button onClick={() => setTour((t) => t + 1)}>Next →</button>
          <button onClick={() => setVoice((v) => !v)} aria-pressed={voice}>{voice ? "Voice on" : "Voice off"}</button>
          <button onClick={stopTour}>Stop</button>
        </div>
      </div>}
      {hover && !picked && <p className="hl-hover">{PARTS.find((p) => p.key === hover)?.name} · tap to read</p>}
      {part && <div className="hl-card" role="dialog" aria-label={part.name}>
        <b>{part.name}</b><p>{part.text}</p><button onClick={() => setPicked(null)}>Close</button></div>}
      <div className="hl-bottom">
        {slice && <label className="hl-slider"><span>Base</span>
          <input type="range" min={-0.3} max={0.85} step={0.01} value={-sliceH} onChange={(e) => setSliceH(-e.target.value)} aria-label="Move the short-axis slice" />
          <span>Apex</span></label>}
        <button className={`hl-main${occluded ? " on" : ""}`} aria-pressed={occluded} onClick={phase === "healthy" ? block : phase === "blocked" ? reopen : healthy}>
          {phase === "healthy" ? "Block the right coronary artery" : phase === "blocked" ? "Open the artery (reperfusion)" : "Back to a healthy heart"}</button>
      </div>
      <div className="hl-zoom" role="group" aria-label="Zoom">
        <button aria-label="Zoom in" onClick={() => zoomBy(0.8)}>+</button><button aria-label="Zoom out" onClick={() => zoomBy(1.25)}>−</button></div>
      {panelEl && createPortal(<SlicePanel ready={ready} slice={slice} h={sliceH} occluded={phase !== "healthy" && sim.infarct > 0.25} onSlice={() => setSlice(true)} />, panelEl)}
      <p className="hl-credit">Model: Mesh-Magnet, CC BY 4.0</p>
    </div>
  );
}
