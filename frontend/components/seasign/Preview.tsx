import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  useMemo,
  Component,
  type ReactNode,
} from "react";
import { dress, paint, planes, type Planes } from "./pixels";
import { type Piece, type Edit } from "./library";
const Drape = lazy(() => import("./Drape"));
class Fallback extends Component<
  { children: ReactNode; alternative: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.alternative : this.props.children;
  }
}
export function useArt(p: Piece, e: Edit) {
  const [base, set] = useState<{ src: string; base: Planes }>(),
    [fail, err] = useState("");
  useEffect(() => {
    let valid = true;
    err("");
    planes(p).then(
      (base) => {
        if (valid) set({ src: p.src, base });
      },
      () => {
        if (valid) err("Could not load this cloth. Please reopen it.");
      },
    );
    return () => {
      valid = false;
    };
  }, [p.src]);
  const img = base?.src === p.src ? base.base : undefined;
  const result = useMemo(
    () => (img ? paint(img, e) : undefined),
    [img, e.inks, e.pick, e.turn, e.locks],
  );
  return { base: img, result, fail };
}
type Props = { p: Piece; edit: Edit };
export function Garment({ p, edit }: Props) {
  const { result, fail } = useArt(p, edit);
  if (fail) return <p role="alert">{fail}</p>;
  return result ? (
    <Fitting e={edit} tile={result.canvas} />
  ) : (
    <div className="ss-loading">Preparing fabric…</div>
  );
}
export function Fitting({ e, tile }: { e: Edit; tile: HTMLCanvasElement }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [error, set] = useState(false);
  useEffect(() => {
    let valid = true;
    const target = document.createElement("canvas");
    const id = requestAnimationFrame(() =>
      dress(target, tile, e).then(
        () => {
          if (valid && ref.current) {
            const ctx = ref.current.getContext("2d")!;
            ctx.clearRect(0, 0, 600, 600);
            ctx.drawImage(target, 0, 0);
          }
        },
        () => {
          if (valid) set(true);
        },
      ),
    );
    return () => {
      valid = false;
      cancelAnimationFrame(id);
    };
  }, [tile, e]);
  if (error)
    return (
      <p role="alert">
        Clothing preview unavailable. Switch to cloth to continue.
      </p>
    );
  return (
    <canvas
      className="ss-garment"
      aria-label={e.garment + (e.back ? " back" : " front") + " preview"}
      ref={ref}
      width={600}
      height={600}
    />
  );
}
export function Fold({ tile, e }: { tile: HTMLCanvasElement; e: Edit }) {
  const [supported] = useState(
    () =>
      typeof window !== "undefined" &&
      !!document.createElement("canvas").getContext("webgl2"),
  );
  const fallback = (
    <div className="ss-flat">
      <p>3D is unavailable here. Here’s the flat cloth.</p>
      <img src={tile.toDataURL()} alt="Your pattern" />
    </div>
  );
  return supported ? (
    <Fallback alternative={fallback}>
      <Suspense fallback={<p className="ss-loading">Unfolding the cloth…</p>}>
        <Drape tile={tile} e={e} />
      </Suspense>
    </Fallback>
  ) : (
    fallback
  );
}
