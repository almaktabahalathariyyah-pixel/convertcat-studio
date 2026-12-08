"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";

interface Cat3DCanvasProps {
  action: "idle" | "joy" | "munch" | "curious";
  sleeping: boolean;
  size?: number;
}

export default function Cat3DCanvas({
  action,
  sleeping,
  size = 148,
}: Cat3DCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({
    action,
    sleeping,
    targetLookX: 0,
    targetLookY: 0,
    actionStart: 0,
  });

  useEffect(() => {
    stateRef.current.action = action;
    stateRef.current.sleeping = sleeping;
    stateRef.current.actionStart = performance.now();
  }, [action, sleeping]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    camera.position.set(0, 0.42, 4.9);
    camera.lookAt(0, 0.2, 0);

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(size, size);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    // Soft Studio 3-Point Lighting (PopMart / Clay toy look)
    const hemi = new THREE.HemisphereLight(0xffffff, 0xd4d4d8, 1.35);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffaf0, 1.45);
    keyLight.position.set(3, 5, 4);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe0e7ff, 0.8);
    rimLight.position.set(-4, 3, -2);
    scene.add(rimLight);

    // Materials (Soft matte clay / mochi finish)
    const furMat = new THREE.MeshStandardMaterial({
      color: 0xfafaf9,
      roughness: 0.65,
      metalness: 0.02,
    });
    const innerEarMat = new THREE.MeshStandardMaterial({
      color: 0xfbcfe8,
      roughness: 0.7,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.12,
      metalness: 0.15,
    });
    const highlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const cheekMat = new THREE.MeshStandardMaterial({
      color: 0xfda4af,
      roughness: 0.75,
    });
    const noseMat = new THREE.MeshStandardMaterial({
      color: 0xfb7185,
      roughness: 0.4,
    });
    const glassesMat = new THREE.MeshStandardMaterial({
      color: 0x5c3a21,
      roughness: 0.3,
      metalness: 0.35,
    });
    const scarfBeigeMat = new THREE.MeshStandardMaterial({
      color: 0xd6c7b2,
      roughness: 0.85,
    });
    const scarfCharcoalMat = new THREE.MeshStandardMaterial({
      color: 0x52525b,
      roughness: 0.85,
    });

    // Root Cat Group
    const catRoot = new THREE.Group();
    scene.add(catRoot);

    // Ground Contact Shadow (soft dark disc)
    const shadowGeo = new THREE.CircleGeometry(0.76, 32);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
    });
    const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = -0.78;
    scene.add(shadowDisc);

    // Chubby Chibi Body (smaller & rounder relative to head!)
    const bodyGroup = new THREE.Group();
    catRoot.add(bodyGroup);

    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.58, 32, 24), furMat);
    torso.scale.set(1.06, 0.9, 0.96);
    torso.position.y = -0.26;
    bodyGroup.add(torso);

    // 4 Cute Tiny Chibi Paws
    const pawGeo = new THREE.SphereGeometry(0.16, 20, 16);
    const pawPositions: [number, number, number][] = [
      [-0.25, -0.66, 0.34],
      [0.25, -0.66, 0.34],
      [-0.38, -0.66, -0.14],
      [0.38, -0.66, -0.14],
    ];
    for (const [px, py, pz] of pawPositions) {
      const paw = new THREE.Mesh(pawGeo, furMat);
      paw.scale.set(1, 0.72, 1.12);
      paw.position.set(px, py, pz);
      bodyGroup.add(paw);
    }

    // 3D Cozy Striped Scarf around Neck (snugger for chibi)
    const scarfGroup = new THREE.Group();
    scarfGroup.position.set(0, 0.16, 0.02);
    bodyGroup.add(scarfGroup);

    const scarfRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.47, 0.13, 16, 32),
      scarfBeigeMat
    );
    scarfRing.rotation.x = Math.PI / 2;
    scarfGroup.add(scarfRing);

    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const stripe = new THREE.Mesh(
        new THREE.TorusGeometry(0.47, 0.136, 12, 8, 0.35),
        scarfCharcoalMat
      );
      stripe.rotation.x = Math.PI / 2;
      stripe.rotation.z = angle;
      scarfGroup.add(stripe);
    }

    const scarfTail = new THREE.Mesh(
      new THREE.BoxGeometry(0.21, 0.38, 0.1),
      scarfBeigeMat
    );
    scarfTail.position.set(0.26, -0.2, 0.46);
    scarfTail.rotation.z = 0.14;
    scarfTail.rotation.x = -0.18;
    scarfGroup.add(scarfTail);

    const scarfTailStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.1, 0.11),
      scarfCharcoalMat
    );
    scarfTailStripe.position.set(0.27, -0.26, 0.47);
    scarfTailStripe.rotation.z = 0.14;
    scarfTailStripe.rotation.x = -0.18;
    scarfGroup.add(scarfTailStripe);

    // Articulated 3D Fluffy Tail
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0.36, -0.46, -0.34);
    bodyGroup.add(tailPivot);

    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.26, 0.12, -0.1),
      new THREE.Vector3(0.38, 0.44, 0.04),
      new THREE.Vector3(0.3, 0.72, 0.1),
    ]);
    const tailMesh = new THREE.Mesh(
      new THREE.TubeGeometry(tailCurve, 20, 0.11, 14, false),
      furMat
    );
    tailPivot.add(tailMesh);
    const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 16), furMat);
    tailTip.position.set(0.3, 0.72, 0.1);
    tailPivot.add(tailTip);

    // 3D Big Chibi Head Group (bigger head = way cuter!)
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.74, 0.05);
    catRoot.add(headGroup);

    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.76, 32, 24), furMat);
    headMesh.scale.set(1.14, 0.96, 0.98);
    headGroup.add(headMesh);

    // 3D Ears (Left & Right pivots for ear twitch)
    const makeEar = (side: -1 | 1) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.48, 0.55, 0.02);
      pivot.rotation.z = -side * 0.28;
      const outer = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.46, 20), furMat);
      outer.position.y = 0.16;
      pivot.add(outer);
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 16), innerEarMat);
      inner.position.set(0, 0.14, 0.07);
      pivot.add(inner);
      return pivot;
    };
    const leftEar = makeEar(-1);
    const rightEar = makeEar(1);
    headGroup.add(leftEar, rightEar);

    // 3D Glossy Eyes (with blink scaling)
    const makeEye = (side: -1 | 1) => {
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(side * 0.28, 0.05, 0.65);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.115, 20, 16), eyeMat);
      eyeGroup.add(ball);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 12), highlightMat);
      glint.position.set(0.035, 0.04, 0.095);
      eyeGroup.add(glint);
      const glint2 = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 10), highlightMat);
      glint2.position.set(-0.03, -0.03, 0.1);
      eyeGroup.add(glint2);
      return eyeGroup;
    };
    const leftEye = makeEye(-1);
    const rightEye = makeEye(1);
    headGroup.add(leftEye, rightEye);

    // 3D Rosy Cheeks
    const cheekGeo = new THREE.SphereGeometry(0.11, 16, 12);
    const leftCheek = new THREE.Mesh(cheekGeo, cheekMat);
    leftCheek.scale.set(1.2, 0.65, 0.4);
    leftCheek.position.set(-0.46, -0.1, 0.56);
    const rightCheek = leftCheek.clone();
    rightCheek.position.x = 0.46;
    headGroup.add(leftCheek, rightCheek);

    // Tiny 3D Pink Nose
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), noseMat);
    nose.scale.set(1.2, 0.8, 0.8);
    nose.position.set(0, -0.06, 0.72);
    headGroup.add(nose);

    // 3D Round Tortoiseshell Glasses
    const glassesGroup = new THREE.Group();
    glassesGroup.position.set(0, 0.05, 0.72);
    const ringGeo = new THREE.TorusGeometry(0.21, 0.028, 12, 28);
    const leftRing = new THREE.Mesh(ringGeo, glassesMat);
    leftRing.position.x = -0.28;
    const rightRing = new THREE.Mesh(ringGeo, glassesMat);
    rightRing.position.x = 0.28;
    const bridge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.16, 10),
      glassesMat
    );
    bridge.rotation.z = Math.PI / 2;
    bridge.position.y = 0.02;
    glassesGroup.add(leftRing, rightRing, bridge);
    headGroup.add(glassesGroup);

    // Track mouse globally so 3D cat head looks at the cursor
    const onMouseMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const nx = Math.max(-1, Math.min(1, (e.clientX - cx) / 420));
      const ny = Math.max(-1, Math.min(1, (e.clientY - cy) / 420));
      stateRef.current.targetLookX = nx;
      stateRef.current.targetLookY = ny;
    };
    window.addEventListener("mousemove", onMouseMove, { passive: true });

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      const t = clock.getElapsedTime();
      const s = stateRef.current;

      // Natural blinking every ~3.6 seconds
      const blinkCycle = t % 3.6;
      const eyeScaleY = s.sleeping
        ? 0.12
        : blinkCycle > 3.46
        ? 0.12
        : 1.0;
      leftEye.scale.y += (eyeScaleY - leftEye.scale.y) * 0.35;
      rightEye.scale.y += (eyeScaleY - rightEye.scale.y) * 0.35;

      // Tail wag in 3D
      const wagSpeed = s.sleeping ? 1.2 : s.action === "joy" ? 10 : 3.2;
      const wagAmp = s.sleeping ? 0.1 : s.action === "joy" ? 0.42 : 0.22;
      tailPivot.rotation.z = Math.sin(t * wagSpeed) * wagAmp;
      tailPivot.rotation.y = Math.cos(t * wagSpeed * 0.7) * 0.15;

      // Ear twitch
      const twitchCycle = t % 4.4;
      const earTwitch = !s.sleeping && twitchCycle > 4.2 ? Math.sin((twitchCycle - 4.2) * 32) * 0.18 : 0;
      leftEar.rotation.z = 0.28 + earTwitch;
      rightEar.rotation.z = -0.28 - earTwitch * 0.5;

      // Body breathing + action states
      if (s.sleeping) {
        catRoot.position.y += (-0.16 - catRoot.position.y) * 0.1;
        bodyGroup.scale.set(1.06 + Math.sin(t * 2) * 0.03, 0.9 - Math.sin(t * 2) * 0.03, 1.04);
        headGroup.rotation.x += (0.28 - headGroup.rotation.x) * 0.08;
        headGroup.rotation.y += (0.12 - headGroup.rotation.y) * 0.08;
        headGroup.rotation.z += (-0.12 - headGroup.rotation.z) * 0.08;
      } else if (s.action === "joy") {
        const jump = Math.abs(Math.sin(t * 9)) * 0.42;
        catRoot.position.y = jump;
        catRoot.rotation.y = Math.sin(t * 7) * 0.45;
        bodyGroup.scale.set(1, 1 + jump * 0.15, 1);
        headGroup.rotation.z = Math.sin(t * 10) * 0.18;
      } else if (s.action === "munch") {
        catRoot.position.y = Math.abs(Math.sin(t * 11)) * 0.1;
        catRoot.rotation.y *= 0.88;
        headGroup.rotation.x = 0.12 + Math.sin(t * 15) * 0.16;
        bodyGroup.scale.set(1 + Math.sin(t * 15) * 0.04, 1 - Math.sin(t * 15) * 0.04, 1);
      } else {
        // Living breathing + smooth 3D head tracking toward mouse cursor
        const breathe = Math.sin(t * 2.5) * 0.025;
        catRoot.position.y += (Math.sin(t * 2.5) * 0.03 - catRoot.position.y) * 0.12;
        catRoot.rotation.y += (s.targetLookX * 0.22 - catRoot.rotation.y) * 0.08;
        bodyGroup.scale.set(1 + breathe, 1 - breathe * 0.7, 1 + breathe);

        const curiousTilt = s.action === "curious" ? Math.sin(t * 4) * 0.24 : 0;
        const targetHeadY = s.targetLookX * 0.52;
        const targetHeadX = s.targetLookY * 0.34;
        headGroup.rotation.y += (targetHeadY - headGroup.rotation.y) * 0.12;
        headGroup.rotation.x += (targetHeadX - headGroup.rotation.x) * 0.12;
        headGroup.rotation.z += (curiousTilt - headGroup.rotation.z) * 0.1;
      }

      // Dynamic shadow shrinks when cat jumps
      const sScale = Math.max(0.5, 1 - Math.max(0, catRoot.position.y) * 0.65);
      shadowDisc.scale.set(sScale, sScale, 1);

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("mousemove", onMouseMove);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [size]);

  return (
    <div
      ref={mountRef}
      style={{ width: size, height: size }}
      className="pointer-events-none select-none"
    />
  );
}
