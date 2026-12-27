"use client";

import { useEffect, useMemo, useRef, type RefObject } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { AdditiveBlending, DoubleSide, Vector2, Vector3, type Mesh, type PerspectiveCamera } from "three";
import { buildCity, buildPin, buildRoute, CITY, EDGE, GROUND, LAND, paintGround, roadAt, ROUTE } from "@/lib/city";
import { whereNow, type Stop } from "@/lib/journey";

type Props = {
  stops: Stop[];
  open: boolean;
  /** The stop being pointed at, if any */
  active: number | null;
  /** The stop being travelled to: the camera dives at it */
  going: number | null;
  reduce: boolean;
  /** Labels over the model, moved along with it */
  labels: RefObject<(HTMLElement | null)[]>;
  /** What the city has to stay clear of */
  panel: RefObject<HTMLElement | null>;
  onActive: (i: number | null) => void;
  onPick: (i: number) => void;
  onReady: () => void;
};

const TILT = 0.72;
const CENTRE = { x: 72, z: 78 };

function City({ stops, open, active, going, reduce, labels, panel, onActive, onPick, onReady }: Props) {
  const { size, gl, invalidate } = useThree();
  const pin = useRef<Mesh>(null);
  const drawn = useRef(false);
  const view = useRef({ x: CENTRE.x, z: CENTRE.z, away: 0, yaw: 0, light: 0 });
  const turn = useRef({ drag: 0, look: 0 });
  const spot = useMemo(() => new Vector3(), []);

  const uniforms = useMemo(() => ({ time: { value: 0 }, focus: { value: new Vector3() } }), []);
  const city = useMemo(buildCity, []);
  const marker = useMemo(buildPin, []);
  const route = useMemo(() => buildRoute(stops.length), [stops.length]);
  const ground = useMemo(() => {
    const [art, water] = paintGround(window.innerWidth < 768 ? 1024 : 2048);
    return { ...uniforms, art: { value: art }, water: { value: water }, here: { value: new Vector2() } };
  }, [uniforms]);

  // Each opening starts a little higher up and settles.
  useEffect(() => {
    if (open) Object.assign(view.current, { x: CENTRE.x, z: CENTRE.z, away: 0, yaw: 0, light: 0 });
    if (open) turn.current = { drag: 0, look: 0 };
  }, [open]);

  useEffect(() => invalidate(), [open, active, going, size, invalidate]);

  // Drag to turn the city, or just move the mouse to lean around it.
  useEffect(() => {
    if (reduce) return;
    const el = gl.domElement;
    let from: number | null = null;
    const down = (e: PointerEvent) => (from = e.clientX);
    const up = () => (from = null);
    const move = (e: PointerEvent) => {
      if (from !== null) {
        turn.current.drag = Math.max(-0.7, Math.min(0.7, turn.current.drag - (e.clientX - from) * 0.004));
        from = e.clientX;
      } else if (e.pointerType === "mouse") turn.current.look = (e.clientX / window.innerWidth - 0.5) * -0.16;
    };
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [gl, reduce]);

  useFrame((state, delta) => {
    const { width: w, height: h } = size;
    if (!w || !h) return;
    const camera = state.camera as PerspectiveCamera;
    const v = view.current;
    const time = reduce ? 1 : performance.now() / 1000;
    const settle = (rate: number) => (reduce ? 1 : 1 - Math.exp(-Math.min(delta, 0.05) * rate));

    // The part of the screen the list leaves free
    const box = panel.current!.getBoundingClientRect();
    const beside = w / h > 0.8;
    const free = beside
      ? { x: (box.right + w) / 2, y: h / 2, w: w - box.right, h }
      : { x: w / 2, y: box.top / 2 + 8, w, h: box.top };
    const reach = 2 * Math.tan((camera.fov * Math.PI) / 360);
    const fit = Math.max((beside ? 146 : 148) / (reach * (free.w / h)), 104 / (reach * (free.h / h)));

    const to = going ?? active;
    const pull = going !== null ? 1 : active !== null ? 0.14 : 0;
    const centre = { x: beside ? CENTRE.x : CENTRE.x - 3, z: CENTRE.z };
    const aim = to === null ? centre : { x: stops[to].x, z: stops[to].y };
    const k = settle(going !== null ? 3.4 : 2.6);
    v.away ||= fit * (reduce ? 1 : 1.45);
    v.away += (fit * (going !== null && !reduce ? 0.3 : 1) - v.away) * k;
    if (going === null || !reduce) {
      v.x += (centre.x + (aim.x - centre.x) * pull - v.x) * k;
      v.z += (centre.z + (aim.z - centre.z) * pull - v.z) * k;
    }
    v.yaw += (turn.current.drag + turn.current.look + (reduce ? 0 : Math.sin(time * 0.16) * 0.05) - v.yaw) * settle(5);
    v.light += ((to === null ? 0 : 1) - v.light) * settle(7);

    camera.position.set(
      v.x + Math.sin(v.yaw) * Math.cos(TILT) * v.away,
      Math.sin(TILT) * v.away,
      v.z + Math.cos(v.yaw) * Math.cos(TILT) * v.away,
    );
    camera.lookAt(v.x, 4, v.z);
    camera.setViewOffset(w, h, w / 2 - free.x, h / 2 - free.y, w, h);
    camera.updateMatrixWorld();

    uniforms.time.value = time % 1000;
    if (to !== null) uniforms.focus.value.set(stops[to].x, stops[to].y, v.light);
    else uniforms.focus.value.z = v.light;

    const here = whereNow();
    ground.here.value.set(here.x, here.y);
    pin.current!.position.set(here.x, roadAt(here.x, here.y) + 1.4 + (reduce ? 0 : Math.sin(time * 2.6) * 0.6), here.y);
    pin.current!.rotation.y = reduce ? 0.6 : time * 1.2;

    stops.forEach((s, i) => {
      const label = labels.current[i];
      if (!label) return;
      spot.set(s.x, s.height, s.y).project(camera);
      const left = ((spot.x + 1) / 2) * w;
      label.dataset.flip = String(left > w - 180);
      label.style.transform = `translate(${left.toFixed(1)}px, ${(((1 - spot.y) / 2) * h).toFixed(1)}px)`;
    });

    if (!drawn.current) {
      drawn.current = true;
      requestAnimationFrame(onReady);
    }
  });

  const point = (i: number | null) => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    gl.domElement.style.cursor = i === null ? "" : "pointer";
    onActive(i);
  };

  return (
    <>
      <mesh geometry={city}>
        <shaderMaterial args={[{ ...CITY, uniforms }]} side={DoubleSide} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[EDGE + GROUND / 2, 0, EDGE + GROUND / 2]}>
        <planeGeometry args={[GROUND, GROUND]} />
        <shaderMaterial args={[{ ...LAND, uniforms: ground }]} />
      </mesh>
      <mesh geometry={route}>
        <shaderMaterial args={[{ ...ROUTE, uniforms }]} side={DoubleSide} blending={AdditiveBlending} transparent depthWrite={false} />
      </mesh>
      <mesh ref={pin} geometry={marker}>
        <shaderMaterial args={[{ ...CITY, uniforms }]} side={DoubleSide} />
      </mesh>
      {/* What you actually click: an unseen drum round each landmark */}
      {stops.map((s, i) => (
        <mesh
          key={s.id}
          position={[s.x, s.height / 2, s.y]}
          onPointerOver={point(i)}
          onPointerOut={point(null)}
          onClick={(e) => {
            e.stopPropagation();
            if (e.delta < 6) onPick(i);
          }}
        >
          <cylinderGeometry args={[14, 15, s.height, 10]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      ))}
    </>
  );
}

export default function CityScene(props: Props) {
  return (
    <Canvas
      flat
      linear
      dpr={[1, 1.75]}
      camera={{ fov: 32, near: 5, far: 1500 }}
      frameloop={!props.open ? "never" : props.reduce ? "demand" : "always"}
      aria-hidden="true"
    >
      <color attach="background" args={[0.092, 0.078, 0.16]} />
      <City {...props} />
    </Canvas>
  );
}
