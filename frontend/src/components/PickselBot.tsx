"use client";

import { useRef, useEffect, useState, useCallback } from "react";
import * as THREE from "three";

interface PickselBotProps {
  state?: "idle" | "processing" | "success" | "error";
  size?: number;
  className?: string;
}

/** Procedural retro-futuristic camera mascot built with Three.js */
export default function PickselBot({
  state = "idle",
  size = 320,
  className = "",
}: PickselBotProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    body: THREE.Group;
    lens: THREE.Group;
    shutter: THREE.Mesh;
    indicators: THREE.Mesh[];
    dial: THREE.Mesh;
    scanRing: THREE.Mesh;
    raf: number;
    mouse: { x: number; y: number };
    clicked: boolean;
    clickTimer: number;
  } | null>(null);

  const [reducedMotion] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  const initScene = useCallback(() => {
    const el = mountRef.current;
    if (!el) return;

    // ── Renderer ──
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(size, size);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);
    el.appendChild(renderer.domElement);

    // ── Scene + camera ──
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.set(0, 0.3, 5.5);

    // ── Lights ──
    const ambient = new THREE.AmbientLight(0xf2ebd9, 0.9);
    scene.add(ambient);

    const key = new THREE.DirectionalLight(0xfff8e8, 2.2);
    key.position.set(3, 5, 4);
    key.castShadow = true;
    scene.add(key);

    const fill = new THREE.DirectionalLight(0x9bcfcd, 0.6);
    fill.position.set(-4, 2, 2);
    scene.add(fill);

    const rim = new THREE.DirectionalLight(0xb49a62, 0.8);
    rim.position.set(0, -3, -4);
    scene.add(rim);

    // ── Material palette ──
    const matIvory = new THREE.MeshStandardMaterial({ color: 0xf2ebdd, roughness: 0.75, metalness: 0.0 });
    const matBrass = new THREE.MeshStandardMaterial({ color: 0xb49a62, roughness: 0.35, metalness: 0.72 });
    const matWalnut = new THREE.MeshStandardMaterial({ color: 0x49382c, roughness: 0.8, metalness: 0.0 });
    const matCharcoal = new THREE.MeshStandardMaterial({ color: 0x272923, roughness: 0.9, metalness: 0.0 });
    const matDarkMetal = new THREE.MeshStandardMaterial({ color: 0x1f211c, roughness: 0.5, metalness: 0.65 });
    const matLens = new THREE.MeshStandardMaterial({ color: 0x0a1012, roughness: 0.05, metalness: 0.0, transparent: true, opacity: 0.92 });
    const matLensRim = new THREE.MeshStandardMaterial({ color: 0xb49a62, roughness: 0.28, metalness: 0.85 });
    const matGlass = new THREE.MeshPhysicalMaterial({ color: 0x1a3340, roughness: 0.02, metalness: 0, transparent: true, opacity: 0.55, transmission: 0.7 });
    const matOlive = new THREE.MeshStandardMaterial({ color: 0x68734d, roughness: 0.75, metalness: 0.0 });
    const matRust = new THREE.MeshStandardMaterial({ color: 0xb9633c, roughness: 0.5, metalness: 0.0, emissive: 0x401000, emissiveIntensity: 0.0 });
    const matGlow = new THREE.MeshStandardMaterial({ color: 0x7fd6a3, roughness: 0.5, metalness: 0, emissive: 0x7fd6a3, emissiveIntensity: 0.9 });
    const matGlowAmber = new THREE.MeshStandardMaterial({ color: 0xe5b95e, roughness: 0.5, metalness: 0, emissive: 0xe5b95e, emissiveIntensity: 1.1 });

    // ══════════════════════════════════════════════════════
    //  ROOT GROUP — entire bot
    // ══════════════════════════════════════════════════════
    const root = new THREE.Group();
    scene.add(root);

    // ── Camera body (main box with beveled look) ──
    const body = new THREE.Group();
    root.add(body);

    // Main chassis
    const chassisGeo = new THREE.BoxGeometry(2.8, 1.9, 1.5, 1, 1, 1);
    const chassis = new THREE.Mesh(chassisGeo, matIvory);
    chassis.castShadow = true;
    body.add(chassis);

    // Olive side panels
    const sideGeo = new THREE.BoxGeometry(0.22, 1.5, 1.22);
    const sideL = new THREE.Mesh(sideGeo, matOlive);
    sideL.position.set(-1.51, 0, 0);
    body.add(sideL);
    const sideR = new THREE.Mesh(sideGeo, matOlive);
    sideR.position.set(1.51, 0, 0);
    body.add(sideR);

    // Top deck — brass strip
    const topGeo = new THREE.BoxGeometry(2.78, 0.16, 1.5);
    const topStrip = new THREE.Mesh(topGeo, matBrass);
    topStrip.position.set(0, 1.03, 0);
    body.add(topStrip);

    // Bottom rail
    const bottomGeo = new THREE.BoxGeometry(2.78, 0.14, 1.5);
    const bottomStrip = new THREE.Mesh(bottomGeo, matWalnut);
    bottomStrip.position.set(0, -1.03, 0);
    body.add(bottomStrip);

    // Viewfinder (top-right)
    const vfBody = new THREE.Group();
    vfBody.position.set(0.75, 1.5, 0);
    body.add(vfBody);

    const vfBase = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.55, 0.42), matDarkMetal);
    vfBody.add(vfBase);
    const vfScreen = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.08), matGlass);
    vfScreen.position.set(0, 0.04, 0.26);
    vfBody.add(vfScreen);

    // Flash capacitor (top-right cylinder)
    const capGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.42, 16);
    const cap = new THREE.Mesh(capGeo, matBrass);
    cap.rotation.z = Math.PI / 2;
    cap.position.set(1.0, 1.52, 0);
    body.add(cap);

    // Shutter button
    const shutterGeo = new THREE.CylinderGeometry(0.14, 0.17, 0.12, 20);
    const shutter = new THREE.Mesh(shutterGeo, matRust);
    shutter.position.set(0.9, 1.1, 0.78);
    shutter.castShadow = true;
    body.add(shutter);

    // ── LENS assembly (front center) ──
    const lens = new THREE.Group();
    lens.position.set(0, 0, 0.84);
    body.add(lens);

    // Bellows-style accordion panels behind lens
    for (let i = 0; i < 4; i++) {
      const bGeo = new THREE.TorusGeometry(0.72 - i * 0.05, 0.04, 8, 32);
      const b = new THREE.Mesh(bGeo, matDarkMetal);
      b.position.z = -0.12 - i * 0.08;
      lens.add(b);
    }

    // Gear ring (outer)
    const gearRingGeo = new THREE.TorusGeometry(0.9, 0.1, 8, 36);
    const gearRing = new THREE.Mesh(gearRingGeo, matDarkMetal);
    lens.add(gearRing);

    // Gear teeth
    for (let i = 0; i < 20; i++) {
      const ang = (i / 20) * Math.PI * 2;
      const toothGeo = new THREE.BoxGeometry(0.08, 0.14, 0.08);
      const tooth = new THREE.Mesh(toothGeo, matDarkMetal);
      tooth.position.set(Math.cos(ang) * 0.9, Math.sin(ang) * 0.9, 0);
      tooth.rotation.z = ang;
      lens.add(tooth);
    }

    // Focus ring (brass)
    const focusRingGeo = new THREE.TorusGeometry(0.72, 0.09, 8, 36);
    const focusRing = new THREE.Mesh(focusRingGeo, matLensRim);
    focusRing.position.z = -0.04;
    lens.add(focusRing);

    // Lens glass (innermost)
    const lensCapGeo = new THREE.CylinderGeometry(0.6, 0.6, 0.08, 40);
    const lensCap = new THREE.Mesh(lensCapGeo, matLens);
    lensCap.rotation.x = Math.PI / 2;
    lensCap.position.z = 0.04;
    lens.add(lensCap);

    const glassGeo = new THREE.CircleGeometry(0.52, 48);
    const glass = new THREE.Mesh(glassGeo, matGlass);
    glass.position.z = 0.09;
    lens.add(glass);

    // Inner lens reflection ring
    const refGeo = new THREE.TorusGeometry(0.3, 0.025, 8, 36);
    const ref = new THREE.Mesh(refGeo, new THREE.MeshStandardMaterial({ color: 0x9bcfcd, roughness: 0.3, metalness: 0.3, emissive: 0x9bcfcd, emissiveIntensity: 0.4 }));
    ref.position.z = 0.1;
    lens.add(ref);

    // ── Status indicator strip (bottom of body) ──
    const indicators: THREE.Mesh[] = [];
    const indColors = [0x7fd6a3, 0xe5b95e, 0xb9633c];
    for (let i = 0; i < 3; i++) {
      const iMat = new THREE.MeshStandardMaterial({
        color: indColors[i],
        emissive: indColors[i],
        emissiveIntensity: 1.0,
        roughness: 0.4,
        metalness: 0,
      });
      const indGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.05, 16);
      const ind = new THREE.Mesh(indGeo, iMat);
      ind.rotation.x = Math.PI / 2;
      ind.position.set(-0.55 + i * 0.55, -0.68, 0.78);
      body.add(ind);
      indicators.push(ind);
    }

    // ── Analog dial (right side) ──
    const dialBase = new THREE.CylinderGeometry(0.3, 0.3, 0.06, 36);
    const dialMesh = new THREE.Mesh(dialBase, matBrass);
    dialMesh.rotation.x = Math.PI / 2;
    dialMesh.position.set(1.1, 0.2, 0.78);
    body.add(dialMesh);

    // Dial needle
    const needleGeo = new THREE.BoxGeometry(0.04, 0.22, 0.03);
    const dial = new THREE.Mesh(needleGeo, matRust);
    dial.position.set(1.1, 0.33, 0.82);
    body.add(dial);

    // ── Scan ring (shows during processing) ──
    const scanGeo = new THREE.TorusGeometry(0.95, 0.025, 8, 60);
    const scanRing = new THREE.Mesh(scanGeo, new THREE.MeshStandardMaterial({
      color: 0x7fd6a3, emissive: 0x7fd6a3, emissiveIntensity: 2.0,
      roughness: 0.3, metalness: 0, transparent: true, opacity: 0,
    }));
    scanRing.position.z = 0.84;
    root.add(scanRing);

    // ── Strap lugs ──
    const lugGeo = new THREE.BoxGeometry(0.14, 0.26, 0.26);
    const lugMat = matDarkMetal;
    const lugL = new THREE.Mesh(lugGeo, lugMat);
    lugL.position.set(-1.65, 0.5, 0.2);
    root.add(lugL);
    const lugR = new THREE.Mesh(lugGeo, lugMat);
    lugR.position.set(1.65, 0.5, 0.2);
    root.add(lugR);

    // Engraved label plate (bottom)
    const plateGeo = new THREE.BoxGeometry(1.1, 0.26, 0.06);
    const plate = new THREE.Mesh(plateGeo, matBrass);
    plate.position.set(-0.4, -0.78, 0.78);
    body.add(plate);

    // ── State ref ──
    const stateRef = {
      renderer, scene, camera, body: root, lens,
      shutter: shutter as THREE.Mesh,
      indicators,
      dial: dial as THREE.Mesh,
      scanRing: scanRing as THREE.Mesh,
      raf: 0,
      mouse: { x: 0, y: 0 },
      clicked: false,
      clickTimer: 0,
    };
    sceneRef.current = stateRef;

    return stateRef;
  }, [size]);

  useEffect(() => {
    const scMaybe = initScene();
    if (!scMaybe) return;
    // Narrow to non-nullable so TypeScript doesn't complain inside closures
    const sc = scMaybe as NonNullable<typeof scMaybe>;

    let t = 0;
    let clickProgress = 0;
    let lensScale = 1;

    function animate() {
      sc.raf = requestAnimationFrame(animate);
      t += 0.016;

      if (reducedMotion) {
        sc.renderer.render(sc.scene, sc.camera);
        return;
      }

      // Idle float
      sc.body.position.y = Math.sin(t * 0.9) * 0.08;
      sc.body.rotation.z = Math.sin(t * 0.7) * 0.015;

      // Mouse tracking — smooth damp
      const targetX = sc.mouse.x * 0.22;
      const targetY = sc.mouse.y * 0.14;
      sc.body.rotation.y += (targetX - sc.body.rotation.y) * 0.07;
      sc.body.rotation.x += (-targetY - sc.body.rotation.x) * 0.07;

      // Lens subtle pulse
      lensScale += (1 - lensScale) * 0.04;
      sc.lens.scale.setScalar(lensScale);

      // Click animation
      if (sc.clicked) {
        clickProgress = Math.min(clickProgress + 0.12, 1);
        sc.shutter.position.z = 0.78 - Math.sin(clickProgress * Math.PI) * 0.08;
        lensScale = 1 + Math.sin(clickProgress * Math.PI) * 0.07;
        (sc.indicators[0].material as THREE.MeshStandardMaterial).emissiveIntensity =
          1.0 + Math.sin(clickProgress * Math.PI * 3) * 0.8;
        if (clickProgress >= 1) {
          sc.clicked = false;
          clickProgress = 0;
        }
      }

      // State-based behaviors
      if (state === "processing") {
        sc.scanRing.rotation.z += 0.045;
        const sr = sc.scanRing.material as THREE.MeshStandardMaterial;
        sr.opacity = 0.75 + Math.sin(t * 3) * 0.2;
        sc.dial.rotation.z += 0.08;
        (sc.indicators[1].material as THREE.MeshStandardMaterial).emissiveIntensity =
          0.5 + Math.abs(Math.sin(t * 4)) * 1.5;
        (sc.indicators[0].material as THREE.MeshStandardMaterial).emissiveIntensity =
          0.3 + Math.abs(Math.sin(t * 3.3)) * 1.0;
      } else if (state === "success") {
        const sr = sc.scanRing.material as THREE.MeshStandardMaterial;
        sr.opacity = Math.max(sr.opacity - 0.03, 0);
        (sc.indicators[0].material as THREE.MeshStandardMaterial).emissiveIntensity =
          1.0 + Math.sin(t * 2) * 0.3;
        (sc.indicators[1].material as THREE.MeshStandardMaterial).emissiveIntensity = 0.2;
      } else if (state === "error") {
        const sr = sc.scanRing.material as THREE.MeshStandardMaterial;
        sr.opacity = Math.max(sr.opacity - 0.05, 0);
        (sc.indicators[2].material as THREE.MeshStandardMaterial).emissiveIntensity =
          0.5 + Math.abs(Math.sin(t * 6)) * 1.5;
        sc.body.rotation.z = Math.sin(t * 14) * 0.03;
      } else {
        // idle — dim processing ring
        const sr = sc.scanRing.material as THREE.MeshStandardMaterial;
        sr.opacity = Math.max(sr.opacity - 0.03, 0);
        sc.dial.rotation.z += 0.006;
        (sc.indicators[0].material as THREE.MeshStandardMaterial).emissiveIntensity =
          0.6 + Math.sin(t * 1.4) * 0.3;
        (sc.indicators[1].material as THREE.MeshStandardMaterial).emissiveIntensity =
          0.3 + Math.sin(t * 2.2 + 1) * 0.2;
        (sc.indicators[2].material as THREE.MeshStandardMaterial).emissiveIntensity = 0.15;
      }

      sc.renderer.render(sc.scene, sc.camera);
    }

    animate();

    // Mouse tracking
    function onMouseMove(e: MouseEvent) {
      const el = mountRef.current;
      if (!el || !sc) return;
      const rect = el.getBoundingClientRect();
      sc.mouse.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      sc.mouse.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    }
    function onMouseLeave() {
      if (sc) { sc.mouse.x = 0; sc.mouse.y = 0; }
    }
    function onClick() {
      if (sc) { sc.clicked = true; }
    }

    const el = mountRef.current;
    if (el) {
      el.addEventListener("mousemove", onMouseMove);
      el.addEventListener("mouseleave", onMouseLeave);
      el.addEventListener("click", onClick);
    }

    return () => {
      cancelAnimationFrame(sc.raf);
      if (el) {
        el.removeEventListener("mousemove", onMouseMove);
        el.removeEventListener("mouseleave", onMouseLeave);
        el.removeEventListener("click", onClick);
        if (el.contains(sc.renderer.domElement)) {
          el.removeChild(sc.renderer.domElement);
        }
      }
      sc.renderer.dispose();
    };
  }, [initScene, reducedMotion, state]);

  if (reducedMotion) {
    // Static SVG fallback
    return (
      <div
        className={`flex items-center justify-center ${className}`}
        style={{ width: size, height: size }}
        aria-label="Picksel camera mascot (static)"
      >
        <svg width={size * 0.6} height={size * 0.5} viewBox="0 0 120 90" fill="none">
          <rect x="10" y="20" width="100" height="60" rx="4" fill="#F2EBDD" stroke="#8C7544" strokeWidth="2"/>
          <rect x="8" y="20" width="10" height="60" rx="2" fill="#68734D"/>
          <rect x="102" y="20" width="10" height="60" rx="2" fill="#68734D"/>
          <circle cx="52" cy="50" r="22" fill="#272923" stroke="#B49A62" strokeWidth="3"/>
          <circle cx="52" cy="50" r="17" fill="#0a1012" stroke="#B49A62" strokeWidth="1.5"/>
          <circle cx="52" cy="50" r="10" fill="#1a3340" opacity="0.8"/>
          <circle cx="52" cy="50" r="4" fill="#9bcfcd" opacity="0.6"/>
          <circle cx="80" cy="30" r="6" fill="#B49A62" stroke="#8C7544" strokeWidth="1"/>
          <rect x="15" y="22" width="30" height="4" rx="1" fill="#B49A62"/>
        </svg>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className={`cursor-pointer select-none ${className}`}
      style={{ width: size, height: size }}
      aria-label="Picksel 3D camera mascot — click to interact"
      role="img"
    />
  );
}
