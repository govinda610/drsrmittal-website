import { Canvas, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import * as THREE from "three";

function Model({ rotY }: { rotY: number }) {
  const { scene } = useGLTF("/models/heart/heart.gltf");
  const { camera } = useThree();
  const obj = useMemo(() => {
    const s = scene.clone(true), box = new THREE.Box3().setFromObject(s), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const g = new THREE.Group(); s.position.sub(c); g.add(s); g.scale.setScalar(2.4 / size.y); g.rotation.y = rotY;
    (window as any).__size = size.toArray(); return g;
  }, [scene, rotY]);
  useEffect(() => {
    (window as any).__pick = (nx: number, ny: number) => {
      const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(nx, ny), camera);
      obj.updateMatrixWorld(true); const hit = rc.intersectObject(obj, true)[0];
      return hit ? { p: hit.point.toArray().map((v) => +v.toFixed(3)), n: hit.face!.normal.clone().transformDirection(hit.object.matrixWorld).toArray().map((v) => +v.toFixed(2)) } : null;
    };
  }, [obj, camera]);
  return <primitive object={obj} />;
}

export default function HeartDebug() {
  const rotY = Number(new URLSearchParams(location.search).get("ry") || 0);
  return (
    <Canvas camera={{ position: [0, 0, 6], fov: 30 }} style={{ width: "100vw", height: "100vh", background: "#444" }}>
      <ambientLight intensity={0.8} /><directionalLight position={[2, 3, 4]} intensity={2} />
      <Model rotY={rotY} /><axesHelper args={[1.6]} />
    </Canvas>
  );
}
