'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Float, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { useGravity } from './GravityEngine';

function ProsperityMedallion({
  pointer,
}: {
  pointer: React.MutableRefObject<{ x: number; y: number }>;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const logoTexture = useTexture('/images/prosperity-logo.png');
  logoTexture.colorSpace = THREE.SRGBColorSpace;

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const targetRotY = pointer.current.x * 0.42 + Math.sin(state.clock.elapsedTime * 0.5) * 0.08;
    const targetRotX = -pointer.current.y * 0.28 + Math.cos(state.clock.elapsedTime * 0.4) * 0.05;

    groupRef.current.rotation.y = THREE.MathUtils.lerp(
      groupRef.current.rotation.y,
      targetRotY,
      Math.min(1, delta * 4.5)
    );
    groupRef.current.rotation.x = THREE.MathUtils.lerp(
      groupRef.current.rotation.x,
      targetRotX,
      Math.min(1, delta * 4.5)
    );
  });

  return (
    <Float speed={1.8} rotationIntensity={0.18} floatIntensity={0.45}>
      <group ref={groupRef}>
        {/* Brushed Gold / Metallic Outer Rim */}
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.66, 1.66, 0.16, 64]} />
          <meshStandardMaterial
            color="#d97706"
            metalness={0.78}
            roughness={0.22}
          />
        </mesh>

        {/* Crisp White Ceramic Core */}
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[1.58, 1.58, 0.18, 64]} />
          <meshStandardMaterial
            color="#ffffff"
            metalness={0.1}
            roughness={0.3}
          />
        </mesh>

        {/* Front Emblem Face (Preserves original proportions & colors) */}
        <mesh position={[0, 0, 0.095]}>
          <circleGeometry args={[1.54, 64]} />
          <meshBasicMaterial map={logoTexture} toneMapped={false} />
        </mesh>

        {/* Back Emblem Face */}
        <mesh position={[0, 0, -0.095]} rotation={[0, Math.PI, 0]}>
          <circleGeometry args={[1.54, 64]} />
          <meshBasicMaterial map={logoTexture} toneMapped={false} />
        </mesh>
      </group>
    </Float>
  );
}

function isWebGLSupported(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

export function Interactive3DLogo() {
  const { reducedMotion, isTouchDevice } = useGravity();
  const [webglReady, setWebglReady] = useState<boolean | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    setWebglReady(isWebGLSupported());
  }, []);

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    pointerRef.current = { x: nx, y: ny };
  }

  function handlePointerLeave() {
    pointerRef.current = { x: 0, y: 0 };
  }

  // Accessible fallback for reduced motion, mobile coarse touch, or missing WebGL
  if (reducedMotion || isTouchDevice || webglReady === false) {
    return (
      <div className="flex flex-col items-center justify-center p-4">
        <img
          src="/images/prosperity-logo.png"
          alt="Prosperity Party Circular Emblem"
          className="h-48 w-48 rounded-full border-4 border-amber-400/60 bg-white object-contain p-1 shadow-2xl"
        />
      </div>
    );
  }

  if (webglReady === null) {
    return (
      <div className="flex h-72 w-full items-center justify-center">
        <img
          src="/images/prosperity-logo.png"
          alt="Loading Prosperity Party Emblem"
          className="h-36 w-36 animate-pulse rounded-full bg-white object-contain p-1 opacity-80"
        />
      </div>
    );
  }

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="h-72 w-full cursor-grab active:cursor-grabbing sm:h-80"
      aria-label="Interactive 3D Prosperity Party Emblem"
    >
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0, 0, 4.6], fov: 40 }}
      >
        <ambientLight intensity={0.75} />
        <directionalLight
          position={[4, 5, 5]}
          intensity={1.35}
          castShadow
        />
        <pointLight position={[-4, -2, 3]} intensity={0.6} color="#10b981" />

        <Suspense fallback={null}>
          <ProsperityMedallion pointer={pointerRef} />
          <Environment preset="city" />
          <ContactShadows
            position={[0, -1.95, 0]}
            opacity={0.38}
            scale={6}
            blur={2.4}
            far={4}
          />
        </Suspense>
      </Canvas>
    </div>
  );
}
