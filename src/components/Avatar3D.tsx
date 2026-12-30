import { useEffect, useRef } from 'react';
import * as THREE from 'three';

export default function Avatar3D({ who, talking, asleep = false }: { who: string; talking: boolean; asleep?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const speaking = useRef(talking);
  speaking.current = talking;
  const sleeping = useRef(asleep);
  sleeping.current = asleep;

  useEffect(() => {
    const el = box.current!;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { el.textContent = '🎓'; return; }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(el.clientWidth, el.clientHeight);
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, el.clientWidth / el.clientHeight, 0.1, 50);
    camera.position.set(0, 0.1, 7);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x5a3d9a, 2.2));
    const key = new THREE.DirectionalLight(0xffd9c9, 2);
    key.position.set(3, 4, 5);
    scene.add(key);

    const mat = (color: number, roughness = 0.55) => new THREE.MeshStandardMaterial({ color, roughness });
    const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => {
      const m = new THREE.Mesh(geo, material);
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      parent.add(m);
      return m;
    };
    const ball = new THREE.SphereGeometry(1, 48, 48);
    const skin = mat(0xf2c09a), hair = mat(0x35203f, 0.35), dark = mat(0x1e1636, 0.2), white = mat(0xffffff, 0.2);
    const girl = who === 'Girl';

    add(scene, ball, mat(girl ? 0xff8a70 : 0x7c5cff), 0, -2.3, 0, 1.55, 1.15, 0.9);
    add(scene, new THREE.CylinderGeometry(0.3, 0.34, 0.6, 32), skin, 0, -1.1, 0);
    const head = new THREE.Group();
    scene.add(head);
    add(head, ball, skin, 0, 0, 0, 1.05, 1.12, 1);
    const cap = new THREE.SphereGeometry(1, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.5);
    add(head, cap, hair, 0, 0.16, -0.06, 1.14, 1.14, 1.12).rotation.x = -0.32;
    if (girl) {
      add(head, ball, hair, 0, -0.25, -0.55, 1.22, 1.45, 0.65);
      add(head, ball, hair, 0.55, 0.78, 0.45, 0.62, 0.32, 0.5).rotation.z = -0.4;
    } else {
      add(head, ball, hair, -0.2, 0.92, 0.35, 0.75, 0.32, 0.7).rotation.z = 0.2;
    }
    const eyes = [-0.36, 0.36].map((x) => {
      const eye = new THREE.Group();
      eye.position.set(x, 0.05, 0.93);
      add(eye, ball, white, 0, 0, 0, 0.17, 0.2, 0.09);
      add(eye, ball, dark, 0, -0.01, 0.07, 0.09, 0.11, 0.05);
      add(eye, ball, white, 0.03, 0.04, 0.12, 0.025, 0.025, 0.02);
      head.add(eye);
      add(head, ball, hair, x, 0.34, 0.95, 0.2, 0.035, 0.05);
      add(head, ball, mat(0xff9d8a, 1), x * 1.55, -0.26, 0.82, 0.16, 0.09, 0.05);
      add(head, ball, skin, x * 2.9, -0.05, 0, 0.16, 0.24, 0.12);
      return eye;
    });
    add(head, ball, skin, 0, -0.18, 1, 0.1, 0.1, 0.1);
    const mouth = add(head, ball, mat(0x8c2f3f), 0, -0.48, 0.9, 0.22, 0.04, 0.08);

    const rings = [1.95, 2.3].map((r, i) => {
      const ring = add(scene, new THREE.TorusGeometry(r, 0.018, 12, 120), new THREE.MeshBasicMaterial({ color: i ? 0xff8a70 : 0xb9a7ff, transparent: true, opacity: 0.6 }), 0, -0.1, -1);
      return ring;
    });

    const dots = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.035, 0), new THREE.MeshStandardMaterial({ color: 0xb9a7ff, emissive: 0x7c5cff }), 90);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 90; i++) {
      const a = i * 2.4;
      dummy.position.set(Math.cos(a) * (2 + (i % 7) * 0.28), ((i * 37) % 90) / 18 - 2.5, Math.sin(a) * 1.5 - 1.5);
      dummy.updateMatrix();
      dots.setMatrixAt(i, dummy.matrix);
    }
    scene.add(dots);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const look = { x: 0, y: 0 };
    const move = (e: PointerEvent) => { look.x = e.clientX / innerWidth - 0.5; look.y = e.clientY / innerHeight - 0.5; };
    const resize = () => {
      renderer.setSize(el.clientWidth, el.clientHeight);
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
    };
    addEventListener('pointermove', move);
    const watch = new ResizeObserver(resize);
    watch.observe(el);

    renderer.setAnimationLoop((ms) => {
      const t = still ? 0 : ms / 1000;
      const on = speaking.current;
      head.rotation.y += (look.x * 0.7 + Math.sin(t * 0.7) * 0.12 - head.rotation.y) * 0.06;
      head.rotation.x += (look.y * 0.3 + (on ? Math.sin(t * 5) * 0.05 : 0) - head.rotation.x) * 0.08;
      head.position.y = Math.sin(t * 1.6) * 0.04;
      eyes.forEach((e) => { e.scale.y = sleeping.current || t % 4 > 3.85 ? 0.1 : 1; });
      mouth.scale.y = on ? 0.05 + Math.abs(Math.sin(t * 11) * Math.sin(t * 4.3)) * 0.17 : 0.035;
      rings.forEach((r, i) => {
        r.scale.setScalar(on ? 1 + Math.sin(t * 6 + i * 2) * 0.05 : 1);
        r.rotation.x = Math.sin(t * 0.5 + i) * 0.5;
        r.rotation.y = t * (i ? -0.3 : 0.4);
      });
      dots.rotation.y = Math.sin(t * 0.25) * 0.4;
      dots.position.y = Math.sin(t * 0.8) * 0.08;
      renderer.render(scene, camera);
    });

    return () => {
      renderer.setAnimationLoop(null);
      removeEventListener('pointermove', move);
      watch.disconnect();
      scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
      renderer.dispose();
      el.textContent = '';
    };
  }, [who]);

  return <div ref={box} className="avatar3d" role="img" aria-label={`${who} examiner`} />;
}
