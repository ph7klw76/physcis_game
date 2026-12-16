import { useEffect, useRef, useState } from "react";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { SVGRenderer } from "three/examples/jsm/renderers/SVGRenderer.js";
import { worlds, release, fmt, type Reading } from "./physics.ts";
import {
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Orbit,
  Pause,
  Play,
  Grid3x3,
} from "lucide-react";
const cyan = 0x63dcff,
  amber = 0xffbe73,
  violet = 0xb090ff;
const vec = (x: number, y = 0, z = 0) => new T.Vector3(x, y, z);
// A studio reflection card provides highlights as the student orbits the apparatus.
function reflection() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const g = c.getContext("2d")!;
  const strip = g.createLinearGradient(0, 0, 0, 256);
  ["#050a15", "#65798b", "#1b2739", "#07101d", "#3d536c", "#05070a"].forEach(
    (v, i) => strip.addColorStop(i / 5, v),
  );
  g.fillStyle = strip;
  g.fillRect(0, 0, 512, 256);
  for (const x of [4, 36, 54, 194, 207, 299, 327, 371, 445, 467]) {
    g.fillStyle = x === 299 ? "#f19843" : x === 54 ? "#65cffa" : "#f9fbff";
    g.fillRect(x, 52, x === 194 ? 8 : 4, 74);
  }
  g.fillStyle = "#fff";
  g.fillRect(0, 25, 495, 21);
  g.fillRect(0, 164, 512, 6);
  const t = new T.CanvasTexture(c);
  t.mapping = T.EquirectangularReflectionMapping;
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
function apparatus(
  i: number,
  x: number,
  z: number,
  seed: string,
  phase: number,
  last: Reading | undefined,
  detailed: boolean,
) {
  const group = new T.Group();
  function ball(p: T.Vector3, r: number, color: number) {
    const main = detailed && r >= 0.16;
    const sphere = new T.Mesh(
      new T.SphereGeometry(r, main ? 48 : 16, main ? 32 : 12),
      main
        ? new T.MeshStandardMaterial({
            color,
            metalness: 0.64,
            roughness: 0.215,
            emissive: color,
            emissiveIntensity: 0.075,
            envMapIntensity: 1.55,
          })
        : new T.MeshPhongMaterial({
            color,
            shininess: 48,
            emissive: color,
            emissiveIntensity: 0.19,
          }),
    );
    sphere.position.copy(p);
    group.add(sphere);
    if (main) {
      const bands = new T.Group();
      bands.position.copy(p);
      bands.rotation.x = Math.PI / 2 + 0.17;
      bands.rotation.z = 0.25;
      for (const h of [-0.33, -0.25, 0.34]) {
        const ring = new T.Mesh(
          new T.TorusGeometry(
            r * Math.sqrt(1 - h * h),
            r * (h === -0.33 ? 0.044 : 0.022),
            8,
            64,
          ),
          new T.MeshStandardMaterial({
            color: h === -0.25 ? color : 0x7891ab,
            metalness: 0.84,
            roughness: 0.24,
            envMapIntensity: 1.3,
            emissive: h === -0.25 ? color : 0x000000,
            emissiveIntensity: 0.55,
          }),
        );
        ring.position.z = r * h;
        bands.add(ring);
      }
      group.add(bands);
    }
  }
  function box(p: T.Vector3, w: number, h: number, d: number, color: number) {
    const mesh = new T.Mesh(
      new T.BoxGeometry(w, h, d),
      detailed
        ? new T.MeshStandardMaterial({
            color,
            roughness: 0.12,
            metalness: 0.46,
            transparent: true,
            opacity: 0.58,
            envMapIntensity: 1.65,
          })
        : new T.MeshPhongMaterial({ color, transparent: true, opacity: 0.65 }),
    );
    mesh.position.copy(p);
    group.add(mesh);
  }
  function path(points: T.Vector3[], color = cyan) {
    if (
      detailed &&
      (i === 4 || i === 6 || i === 7) &&
      points[0].distanceTo(points[points.length - 1]) > 0.001
    ) {
      group.add(
        new T.Mesh(
          new T.TubeGeometry(
            new T.CatmullRomCurve3(points),
            Math.max(1, points.length - 1),
            i === 4 ? 0.035 : color === amber ? 0.023 : 0.014,
            8,
            false,
          ),
          new T.MeshStandardMaterial({
            color,
            roughness: 0.23,
            metalness: 0.56,
            emissive: color,
            emissiveIntensity: 0.35,
          }),
        ),
      );
      return;
    }
    group.add(
      new T.Line(
        new T.BufferGeometry().setFromPoints(points),
        new T.LineBasicMaterial({ color }),
      ),
    );
  }
  function line(p: T.Vector3, length: number, vertical = false, color = cyan) {
    if (length === 0) return;
    group.add(
      new T.ArrowHelper(
        vertical ? vec(0, Math.sign(length)) : vec(Math.sign(length)),
        p,
        Math.abs(length),
        color,
        Math.min(0.25, Math.abs(length) * 0.4),
        0.16,
      ),
    );
  }
  const series = (n: number, f: (v: number) => T.Vector3) =>
    Array.from({ length: n + 1 }, (_, j) => f(j / n));
  const w = worlds[i],
    u = (x - w.x[2]) / (w.x[3] - w.x[2]),
    v = (z - w.z[2]) / (w.z[3] - w.z[2]);
  const y = last && last.x === x && last.z === z ? last.y : undefined;
  // Machined housings sit outside the scientific paths and are deliberately
  // uncalibrated. The observed arrows and waveforms are drawn independently.
  if (detailed) {
    function part(
      geo: T.BufferGeometry,
      p: T.Vector3,
      color = 0x80909e,
      glow = false,
    ) {
      const obj = new T.Mesh(
        geo,
        new T.MeshStandardMaterial({
          color,
          metalness: glow ? 0.21 : 0.87,
          roughness: glow ? 0.27 : 0.32,
          emissive: glow ? color : 0,
          emissiveIntensity: 0.74,
          envMapIntensity: 1.45,
        }),
      );
      obj.position.copy(p);
      group.add(obj);
      return obj;
    }
    function plate(
      p: T.Vector3,
      w: number,
      h: number,
      d: number,
      col = 0x546374,
    ) {
      return part(new T.BoxGeometry(w, h, d), p, col);
    }
    function optic(p: T.Vector3, r: number, col: number) {
      for (let n = -2; n <= 2; n++) {
        const ring = part(
          new T.TorusGeometry(r * (n === 0 ? 0.86 : 1), 0.035, 8, 40),
          p.clone().add(vec(n * 0.066)),
          n === 0 ? col : n % 2 ? 0x475568 : 0xb4c6d6,
          n === 0,
        );
        ring.rotation.y = Math.PI / 2;
      }
      plate(p.clone().add(vec(0, -r - 0.13)), 0.3, 0.29, 0.25);
      plate(p.clone().add(vec(0, -r - 0.27)), 0.55, 0.07, 0.92);
    }
    if ([1, 2, 4, 5, 6, 7].includes(i)) {
      const rail = i === 7 ? -1.43 : i === 4 ? -0.61 : -1.19;
      for (const side of [-1, 1]) {
        plate(vec(0, rail, side * 0.52), 7.33, 0.07, 0.095, 0x94a3b8);
        for (let k = 0; k < 3; k++)
          plate(
            vec(k * 3.32 - 3.32, rail - 0.11, side * 0.52),
            0.17,
            0.2,
            0.17,
          );
      }
    }
    if (i === 1 || i === 2) {
      for (const side of [-1, 1])
        optic(vec(side * 3.28), 0.83, i === 1 ? cyan : amber);
      for (let n = -2; n < 3; n++)
        plate(vec(n * 1.2, -1.1, 0), 0.095, 0.06, 1.22);
    }
    if (i === 4) {
      plate(vec(endX(), -0.51, 0), 0.71, 0.12, 1.18, 0x96896d);
      plate(vec(-3.12, 0, 0), 0.22, 2.09, 1.05);
      for (const side of [-1, 1])
        for (const a of [-1, 1])
          part(
            new T.CylinderGeometry(0.077, 0.077, 0.25, 8),
            vec(-3.12, side * 0.8, 0.35 * a),
            0xa8bacb,
          ).rotation.z = Math.PI / 2;
    }
    function endX() {
      return 0.56 * (phase ? release(seed, x, z, phase) : x);
    }
    if (i === 5)
      for (const a of [-1, 1]) {
        const p = vec(0, 0, a * 1.08);
        for (let j = -3; j < 4; j++)
          part(
            new T.TorusGeometry(1.22, 0.035, 8, 68),
            p.clone().add(vec(0, 0, j * 0.074)),
            0xc87843,
          );
        plate(vec(0, -1.3, a * 1.08), 1.33, 0.19, 0.61);
      }
    if (i === 6)
      for (const a of [-1, 1])
        plate(vec(3.57 * a, 0, 0), 0.115, 2.12, 1.55, 0x516980);
    if (i === 7)
      for (const a of [-1, 1]) optic(vec(3.19 * a), 0.82, a < 0 ? cyan : amber);
    if (i === 8) {
      plate(vec(0, -0.54), 6.25, 0.13, 3.89);
      for (let n = 0; n < 60; n++) {
        const center = vec(
          ((n % 12) - 5.5) * 0.48,
          -0.41,
          (Math.floor(n / 12) - 2) * 0.72,
        );
        const up = (((n * 37) % 60) + 0.5) / 60 < ((y ?? 0) + 1) / 2;
        part(new T.CylinderGeometry(0.157, 0.191, 0.13, 16), center, 0x273644);
        part(
          new T.TorusGeometry(0.133, 0.019, 5, 16),
          center.clone().add(vec(0, 0.07)),
          y === undefined ? 0x687787 : up ? cyan : amber,
          y !== undefined,
        ).rotation.x = Math.PI / 2;
      }
    }
    if (i === 0 || i === 3 || i === 9) {
      const rad = 1.5 + 3 * u;
      for (const a of [-1, 1]) {
        const mount = vec((a * rad) / 2, -1, 0);
        part(new T.CylinderGeometry(0.5, 0.63, 0.23, 48), mount);
        part(
          new T.TorusGeometry(0.498, 0.021, 8, 54),
          mount.clone().add(vec(0, 0.12)),
          a < 0 ? amber : cyan,
          true,
        ).rotation.x = Math.PI / 2;
        if (i === 3)
          for (const d of [0, 0.2, 0.4])
            part(
              new T.TorusGeometry(0.55, 0.023, 6, 40),
              mount.clone().add(vec(0, 0.29 + d)),
              0x966341,
            ).rotation.x = Math.PI / 2;
        if (i === 9 && a > 0)
          for (const b of [-1, 1])
            plate(vec(rad / 2, 0, b * 0.33), 0.48, 0.035, 0.26, 0x243a77);
      }
      plate(vec(0, -1.22), 6.4, 0.12, 0.45);
    }
  }
  switch (i) {
    case 0:
    case 3:
    case 9: {
      const r = 1.5 + 3 * u;
      ball(vec(-r / 2), i === 0 ? 0.45 + 0.32 * v : 0.54, amber);
      ball(vec(r / 2), 0.23, cyan);
      path([vec(-r / 2), vec(r / 2)], 0x6889aa);
      for (const s of [0.8, 1, 1.2])
        path(
          series(80, (t) =>
            vec(
              -r / 2 + 0.85 * s * Math.cos(t * 6.283),
              0,
              0.85 * s * Math.sin(t * 6.283),
            ),
          ),
          0x467f99,
        );
      if (i === 9) line(vec(r / 2), z * 0.26, true, violet);
      if (y !== undefined)
        line(vec(r / 2, 0.33), (i === 3 ? 1 : -1) * Math.tanh(y) * 1.45);
      break;
    }
    case 1:
    case 2:
      ball(vec(-1), 0.36, cyan);
      line(vec(-0.6), x * 0.4);
      if (i === 1) line(vec(-1, 0.6), z * 0.4, false, amber);
      else
        for (let j = 0; j < 20 + v * 35; j++)
          ball(
            vec(
              ((j * 1.619) % 6) - 3,
              ((j * 0.347) % 2.4) - 1.2,
              Math.sin(j) * 0.7,
            ),
            0.035,
            amber,
          );
      if (y !== undefined)
        line(
          vec(-1, -0.6),
          (i === 1 ? 1 : -1) * Math.tanh(y) * 1.8,
          false,
          violet,
        );
      break;
    case 4: {
      const end = 0.56 * (phase ? release(seed, x, z, phase) : x);
      box(vec(-3), 0.12, 2, 1, amber);
      path(
        series(250, (t) =>
          vec(
            -3 + (end + 3) * t,
            0.22 * Math.sin(20 * Math.PI * t),
            0.22 * Math.cos(20 * Math.PI * t),
          ),
        ),
      );
      ball(vec(end), 0.25 + 0.36 * v, amber);
      path([vec(0, -1), vec(0, 1)], violet);
      break;
    }
    case 5:
      for (let k = -3; k <= 3; k++)
        for (let h = -1; h <= 1; h++)
          path([vec(k, h, -0.4), vec(k, h, 0.4)], 0x466d86);
      ball(vec(0), 0.16 + 0.08 * Math.abs(z), z >= 0 ? cyan : amber);
      line(vec(0), 0.45 * x);
      if (y !== undefined) line(vec(0), 1.4 * Math.tanh(y), true, violet);
      break;
    case 6:
      for (let k = 0; k < 9; k++)
        path(
          series(180, (t) =>
            vec(
              7 * t - 3.5,
              0.8 * Math.sin(x * (7 * t - 3.5) - 2 * Math.PI * phase),
              k * 0.17 - 0.68,
            ),
          ),
          k === 4 ? amber : cyan,
        );
      break;
    case 7:
      box(vec(0), x, 2.6, 1, violet);
      // Amplitude envelopes only. Phase cannot be inferred from transmission.
      for (const direction of [-1, 1]) {
        const height = 0.68 * direction;
        path([vec(-3, height), vec(-x / 2, height)], cyan);
        if (y !== undefined && y >= 0)
          path(
            [vec(x / 2, height * Math.sqrt(y)), vec(3, height * Math.sqrt(y))],
            amber,
          );
      }
      line(vec(-3), 3 - x / 2, false, cyan);
      break;
    case 8:
      for (let j = 0; j < 60; j++) {
        if (y === undefined) {
          ball(
            vec(((j % 12) - 5.5) * 0.48, 0, (Math.floor(j / 12) - 2) * 0.72),
            0.07,
            0x75849a,
          );
          continue;
        }
        const up = (((j * 37) % 60) + 0.5) / 60 < ((y ?? 0) + 1) / 2;
        line(
          vec(
            ((j % 12) - 5.5) * 0.48,
            -0.23 * (up ? 1 : -1),
            Math.floor(j / 12) * 0.72 - 1.44,
          ),
          up ? 0.52 : -0.52,
          true,
          up ? cyan : amber,
        );
      }
      break;
  }
  return group;
}
const description = [
  "Source and probe · measured pull in cyan",
  "Speed in cyan · push in amber · response in violet",
  "Medium and speed · drag in violet",
  "Pair separation · force in cyan",
  "Release from rest · violet marks equilibrium",
  "Charge and velocity · force in violet",
  "Wave profile · amber marks the center line",
  "Amplitude envelopes · transmitted magnitude in amber",
  "60 representative sites · cyan up, amber down",
  "Launch in violet · inward response in cyan",
];
export default function Stage({
  suspended,
  reading,
  i,
  x,
  z,
  last,
  seed,
}: {
  i: number;
  x: number;
  z: number;
  last?: Reading;
  seed: string;
  suspended: boolean;
  reading: number;
}) {
  const names = [
    "Orbital balance",
    "Impulse rail",
    "Drag chamber",
    "Radial trap",
    "Spring clock",
    "Field mapping rig",
    "Wave guide",
    "Barrier chamber",
    "Spin array",
    "Return orbit",
  ];
  const [frame, step] = useState(0);
  const [cycling, cycle] = useState(false),
    [spin, orbit] = useState(false),
    [gridOn, setGrid] = useState(true),
    [zoom, adjust] = useState(1);
  const sceneControls = useRef<() => void>(() => {}),
    real = useRef(false);
  const view = useRef({ spin, gridOn, zoom });
  useEffect(() => {
    // Preserve the student’s view while the briefing owns the display.
    view.current = { spin: spin && !suspended, gridOn, zoom };
    sceneControls.current();
  }, [spin, gridOn, zoom, suspended]);
  const showTime =
    (i === 4 || i === 6) && last && last.x === x && last.z === z && last.y > 0;
  const phase = showTime ? frame / 16 : 0;
  useEffect(() => {
    step(0);
    cycle(false);
  }, [x, z, last]);
  useEffect(() => {
    if (suspended || !cycling || !showTime) return;
    const id = setInterval(() => step((n) => (n + 1) % 16), 150);
    return () => clearInterval(id);
  }, [cycling, showTime, suspended]);

  const mount = useRef<HTMLDivElement>(null),
    reset = useRef(() => {});
  const update = useRef<(g: T.Group) => void>(() => {});
  useEffect(() => {
    const el = mount.current!,
      scene = new T.Scene(),
      camera = new T.OrthographicCamera(-4, 4, 2, -2, 0.1, 100);
    camera.position.set(0, i === 8 ? 6 : 3, 9);
    let renderer: T.WebGLRenderer | SVGRenderer;
    const canvas = document.createElement("canvas");
    let environment: T.Texture | undefined;
    if (canvas.getContext("webgl2")) {
      renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
      environment = reflection();
      scene.environment = environment;
      real.current = true;
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    } else {
      real.current = false;
      renderer = new SVGRenderer();
      renderer.setPrecision(2);
    }
    el.appendChild(renderer.domElement);
    const controls = new OrbitControls(camera, el);
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.saveState();
    const grid = new T.GridHelper(10, 30, 0x367498, 0x2b526e);
    grid.position.y = -1.44;
    grid.material.transparent = true;
    grid.material.opacity = 0.43;
    grid.material.depthWrite = false;
    scene.add(grid);
    scene.add(new T.HemisphereLight(0xd8eaff, 0x414f67, 1.35));
    const rim = new T.DirectionalLight(0x9bddff, 3.5);
    rim.position.set(3, 2, -4);
    scene.add(rim);
    const reflected = new T.PointLight(
      [
        0xffb72b, 0x3bebff, 0xf48231, 0xe74062, 0xe2aa47, 0x42ffbb, 0x675dff,
        0xbb50ff, 0x32ffff, 0xffc669,
      ][i],
      23,
      13,
    );
    reflected.position.set(2, 1, 2);
    scene.add(reflected);
    const light = new T.DirectionalLight(0xffffff, 2.5);
    light.position.set(-3, 5, 4);
    scene.add(light);
    let current: T.Group | undefined;
    const draw = () => renderer.render(scene, camera);
    const dispose = (obj: T.Object3D) =>
      obj.traverse((o) => {
        if (o instanceof T.Mesh || o instanceof T.Line) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
    update.current = (g) => {
      if (current) {
        scene.remove(current);
        dispose(current);
      }
      scene.add(g);
      current = g;
      draw();
    };
    controls.addEventListener("change", draw);
    let animation = 0,
      previous = 0;
    const animate = (now: number) => {
      if (!view.current.spin) return;
      if (now - previous >= 32) {
        camera.position.applyAxisAngle(
          vec(0, 1),
          Math.min(0.06, (now - previous) * 0.00033),
        );
        controls.update();
        previous = now;
      }
      animation = requestAnimationFrame(animate);
    };
    sceneControls.current = () => {
      cancelAnimationFrame(animation);
      grid.visible = view.current.gridOn;
      camera.zoom = view.current.zoom;
      camera.updateProjectionMatrix();
      draw();
      if (view.current.spin) {
        previous = performance.now();
        animation = requestAnimationFrame(animate);
      }
    };
    reset.current = () => {
      orbit(false);
      adjust(1);
      setGrid(true);
      controls.reset();
      draw();
    };
    const resize = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = el;
      if (!w || !h) return;
      camera.right = Math.max(4.35, (2.14 * w) / h);
      camera.left = -camera.right;
      camera.top = (camera.right * h) / w;
      camera.bottom = -camera.top;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      draw();
    });
    resize.observe(el);
    const rotate = (e: KeyboardEvent) => {
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
        e.preventDefault();
        camera.position.applyAxisAngle(
          e.key === "ArrowLeft" || e.key === "ArrowRight" ? vec(0, 1) : vec(1),
          e.key === "ArrowRight" || e.key === "ArrowDown" ? 0.15 : -0.15,
        );
        controls.update();
      }
    };
    el.addEventListener("keydown", rotate);
    return () => {
      el.removeEventListener("keydown", rotate);
      cancelAnimationFrame(animation);
      environment?.dispose();
      controls.dispose();
      resize.disconnect();
      dispose(scene);
      if (renderer instanceof T.WebGLRenderer) renderer.dispose();
      el.replaceChildren();
    };
  }, [i]);
  useEffect(
    () => update.current(apparatus(i, x, z, seed, phase, last, real.current)),
    [i, x, z, last, seed, phase],
  );
  return (
    <div className="stage" data-room={[0, 3, 1, 0, 1, 3, 2, 2, 3, 0][i]}>
      <div className="rigLabel">
        <strong>{names[i]}</strong>
        <small>
          {reading ? "Reading " + String(reading).padStart(2, "0") : "Standby"}
        </small>
      </div>
      {reading > 0 && (
        <div aria-hidden="true" className="readSweep" key={reading} />
      )}

      <div
        className="viewport"
        role="img"
        tabIndex={0}
        aria-label={description[i] + ". Drag or use arrow keys to rotate."}
        ref={mount}
      />
      <div className="cameraBar" role="group" aria-label="Camera controls">
        <button
          aria-label="Zoom out"
          title="Zoom out"
          disabled={zoom <= 0.75}
          onClick={() => adjust((v) => Math.max(0.75, v - 0.25))}
        >
          <ZoomOut />
        </button>
        <output aria-label="Camera zoom">{zoom * 100}%</output>
        <button
          aria-label="Zoom in"
          title="Zoom in"
          disabled={zoom >= 2}
          onClick={() => adjust((v) => Math.min(2, v + 0.25))}
        >
          <ZoomIn />
        </button>
        <button
          aria-label="Orbit camera"
          title="Orbit camera"
          aria-pressed={spin}
          onClick={() => orbit(!spin)}
        >
          {spin ? <Pause /> : <Orbit />} Orbit
        </button>
        <button
          aria-label="Show reference grid"
          title="Show reference grid"
          aria-pressed={gridOn}
          onClick={() => setGrid(!gridOn)}
        >
          <Grid3x3 />
        </button>
        <button
          aria-label="Reset camera"
          title="Reset camera"
          onClick={() => reset.current()}
        >
          <RotateCcw />
        </button>
      </div>
      <span>{description[i]} · schematic</span>
      {showTime && (
        <div className="phase">
          <button onClick={() => cycle(!cycling)}>
            {cycling ? <Pause /> : <Play />}
            {cycling ? "Pause cycle" : "Play cycle"}
          </button>
          <button
            onClick={() => {
              cycle(false);
              step((frame + 1) % 17);
            }}
          >
            Step 1/16 cycle
          </button>
          <button
            onClick={() => {
              cycle(false);
              step(0);
            }}
          >
            Rewind
          </button>
          <output>
            t ≈ {fmt((i === 4 ? last.y : (2 * Math.PI) / last.y) * phase)} s
          </output>
          <small>
            Time scaled to measured {i === 4 ? "period" : "frequency"}. The
            shape is illustrative.
          </small>
        </div>
      )}
    </div>
  );
}
