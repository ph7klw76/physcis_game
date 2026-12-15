import { useEffect, useRef, useState } from "react";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { SVGRenderer } from "three/examples/jsm/renderers/SVGRenderer.js";
import { worlds, release, fmt, type Reading } from "./physics.ts";
import { RotateCcw } from "lucide-react";
const cyan = 0x63dcff,
  amber = 0xffbe73,
  violet = 0xb090ff;
const vec = (x: number, y = 0, z = 0) => new T.Vector3(x, y, z);
function apparatus(
  i: number,
  x: number,
  z: number,
  seed: string,
  phase: number,
  last?: Reading,
) {
  const group = new T.Group();
  function ball(p: T.Vector3, r: number, color: number) {
    const sphere = new T.Mesh(
      new T.SphereGeometry(r, 24, 16),
      new T.MeshPhongMaterial({
        color,
        shininess: 45,
        emissive: color,
        emissiveIntensity: 0.15,
      }),
    );
    sphere.position.copy(p);
    group.add(sphere);
  }
  function box(p: T.Vector3, w: number, h: number, d: number, color: number) {
    const mesh = new T.Mesh(
      new T.BoxGeometry(w, h, d),
      new T.MeshPhongMaterial({ color, transparent: true, opacity: 0.65 }),
    );
    mesh.position.copy(p);
    group.add(mesh);
  }
  function path(points: T.Vector3[], color = cyan) {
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
}) {
  const [frame, step] = useState(0);
  const showTime =
    (i === 4 || i === 6) && last && last.x === x && last.z === z && last.y > 0;
  const phase = showTime ? frame / 16 : 0;
  useEffect(() => step(0), [x, z, last]);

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
    if (canvas.getContext("webgl2")) {
      renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    } else {
      renderer = new SVGRenderer();
      renderer.setPrecision(2);
    }
    el.appendChild(renderer.domElement);
    const controls = new OrbitControls(camera, el);
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.saveState();
    const grid = new T.GridHelper(12, 24, 0x275277, 0x183047);
    grid.position.y = -1.44;
    scene.add(grid);
    scene.add(new T.AmbientLight(0xcddcff, 1.15));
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
    reset.current = () => controls.reset();
    const resize = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = el;
      if (!w || !h) return;
      camera.right = Math.max(4, (1.95 * w) / h);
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
      controls.dispose();
      resize.disconnect();
      dispose(scene);
      if (renderer instanceof T.WebGLRenderer) renderer.dispose();
      el.replaceChildren();
    };
  }, [i]);
  useEffect(
    () => update.current(apparatus(i, x, z, seed, phase, last)),
    [i, x, z, last, seed, phase],
  );
  return (
    <div className="stage">
      <div
        className="viewport"
        role="img"
        tabIndex={0}
        aria-label={description[i] + ". Drag or use arrow keys to rotate."}
        ref={mount}
      />
      <button aria-label="Reset camera" onClick={() => reset.current()}>
        <RotateCcw />
      </button>
      <span>{description[i]} · schematic</span>
      {showTime && (
        <div className="phase">
          <button onClick={() => step((frame + 1) % 17)}>
            Step 1/16 cycle
          </button>
          <button onClick={() => step(0)}>Rewind</button>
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
