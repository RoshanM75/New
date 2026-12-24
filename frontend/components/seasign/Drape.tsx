import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  CanvasTexture,
  DoubleSide,
  Mesh,
  MirroredRepeatWrapping,
  RepeatWrapping,
  SRGBColorSpace,
} from "three";
import type { Edit } from "./library";

type Props = { tile: HTMLCanvasElement; e: Edit };
function Swatch({ tile, e }: Props) {
  const ref = useRef<Mesh>(null);
  const fabric = useMemo(() => {
    const t = new CanvasTexture(tile);
    t.colorSpace = SRGBColorSpace;
    t.wrapS = e.flip ? MirroredRepeatWrapping : RepeatWrapping;
    t.wrapT = RepeatWrapping;
    t.repeat.set(360 / e.mm, 360 / e.mm);
    t.offset.set(e.x / 100, -e.y / 100);
    t.anisotropy = 4;
    return t;
  }, [tile, e.mm, e.flip, e.x, e.y]);
  useEffect(() => () => fabric.dispose(), [fabric]);
  const still = useMemo(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );
  useFrame(({ clock, pointer }) => {
    const m = ref.current;
    if (!m) return;
    const geo = m.geometry,
      v = geo.getAttribute("position"),
      uv = geo.getAttribute("uv");
    const t = still ? 0 : clock.elapsedTime;
    for (let i = 0; i < v.count; i++) {
      const x = uv.getX(i),
        y = 1 - uv.getY(i),
        s = x * 18 + 0.9 * y * Math.sin(t * 0.72 + x * 4) + 1.8 * y * pointer.x;
      v.setXYZ(
        i,
        (x - 0.5) * 3.45 + 0.12 * y * Math.sin(t * 0.7 + y * 3),
        1.65 - y * 3.35 - 0.09 * y * Math.cos(s),
        (0.112 * Math.sin(s) + 0.035 * Math.sin(2 * s + 0.5)) * (1 + y * 0.6) +
          0.19 * y * Math.sin(3 * x + t * 0.65),
      );
    }
    v.needsUpdate = true;
    geo.computeVertexNormals();
    m.rotation.y = pointer.x * 0.35;
    m.rotation.x = pointer.y * 0.12;
  });
  return (
    <mesh ref={ref}>
      <planeGeometry args={[3.45, 3.35, 84, 42]} />
      <meshStandardMaterial map={fabric} roughness={0.89} side={DoubleSide} />
    </mesh>
  );
}
export default function Drape(props: Props) {
  return (
    <div
      className="ss-fold"
      aria-label="Pattern draped over a 36 cm square of cloth"
    >
      <Canvas
        frameloop={
          window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "demand"
            : "always"
        }
        camera={{ position: [0, 0, 5.25], fov: 45 }}
        dpr={[1, 1.6]}
      >
        <ambientLight intensity={1.4} />
        <directionalLight intensity={2.45} position={[3, 4, 4]} />
        <Swatch {...props} />
      </Canvas>
    </div>
  );
}
