import React, { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';

export type VaultStage = 'masked' | 'verified' | 'locked';

interface BlindVault3DProps {
  stage: VaultStage;
  isDark: boolean;
}

class VaultErrorBoundary extends Component<
  { children: React.ReactNode; fallback: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; fallback: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

const MechanicalVaultDial: React.FC<{ stage: VaultStage; isDark: boolean }> = ({
  stage,
  isDark,
}) => {
  const outerRingRef = useRef<THREE.Group>(null);
  const middleRingRef = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Group>(null);

  const ticks = useMemo(() => Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2), []);
  const lugs = useMemo(() => Array.from({ length: 4 }, (_, i) => (i / 4) * Math.PI * 2), []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    if (outerRingRef.current) {
      const targetRot = stage === 'masked' ? 0 : stage === 'verified' ? Math.PI / 6 : Math.PI / 2;
      outerRingRef.current.rotation.z = THREE.MathUtils.lerp(
        outerRingRef.current.rotation.z,
        targetRot,
        dt * 4
      );
    }

    if (middleRingRef.current) {
      if (stage === 'verified') {
        middleRingRef.current.rotation.z += dt * 0.9;
      } else {
        const target = stage === 'locked' ? -Math.PI / 4 : 0;
        middleRingRef.current.rotation.z = THREE.MathUtils.lerp(
          middleRingRef.current.rotation.z,
          target,
          dt * 4.5
        );
      }
      const targetZ = stage === 'locked' ? 0.16 : 0;
      middleRingRef.current.position.z = THREE.MathUtils.lerp(
        middleRingRef.current.position.z,
        targetZ,
        dt * 4.5
      );
    }

    if (coreRef.current) {
      const targetZ = stage === 'locked' ? 0.36 : stage === 'verified' ? 0.12 : 0;
      coreRef.current.position.z = THREE.MathUtils.lerp(coreRef.current.position.z, targetZ, dt * 5);
      coreRef.current.rotation.z = Math.sin(t * 0.7) * 0.12;
    }
  });

  const metalDark = isDark ? '#181b21' : '#252a33';
  const metalSilver = isDark ? '#d4d8e0' : '#b2b8c4';
  const lime = '#C8FF2E';
  const coreLit = stage === 'locked';
  const scanning = stage === 'verified';

  return (
    <group rotation={[0.18, -0.24, 0]}>
      {/* Outer Machined Housing Ring + 12 Precision Index Ticks */}
      <group ref={outerRingRef}>
        <mesh>
          <torusGeometry args={[1.38, 0.12, 24, 64]} />
          <meshStandardMaterial color={metalDark} metalness={0.85} roughness={0.28} />
        </mesh>
        {ticks.map((angle, idx) => (
          <mesh
            key={idx}
            position={[Math.cos(angle) * 1.38, Math.sin(angle) * 1.38, 0.1]}
            rotation={[0, 0, angle]}
          >
            <boxGeometry args={[0.14, 0.032, 0.06]} />
            <meshStandardMaterial
              color={idx % 3 === 0 && (coreLit || scanning) ? lime : metalSilver}
              emissive={idx % 3 === 0 && coreLit ? lime : '#000000'}
              emissiveIntensity={coreLit ? 0.8 : 0}
              metalness={0.85}
              roughness={0.22}
            />
          </mesh>
        ))}
      </group>

      {/* Middle Rotating Titanium Tumbler Ring + 4 Locking Lugs */}
      <group ref={middleRingRef}>
        <mesh>
          <torusGeometry args={[0.92, 0.095, 20, 48]} />
          <meshStandardMaterial color={metalSilver} metalness={0.92} roughness={0.18} />
        </mesh>
        {lugs.map((angle, idx) => (
          <mesh
            key={idx}
            position={[Math.cos(angle) * 0.92, Math.sin(angle) * 0.92, 0.04]}
            rotation={[0, 0, angle]}
          >
            <boxGeometry args={[0.24, 0.11, 0.12]} />
            <meshStandardMaterial color={metalDark} metalness={0.8} roughness={0.3} />
          </mesh>
        ))}
      </group>

      {/* Inner Precision Identity Vault Core */}
      <group ref={coreRef}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.48, 0.52, 0.24, 32]} />
          <meshStandardMaterial color={metalDark} metalness={0.75} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0, 0.13]}>
          <torusGeometry args={[0.31, 0.038, 16, 40]} />
          <meshStandardMaterial
            color={coreLit ? lime : scanning ? '#e5e7eb' : '#6b7280'}
            emissive={coreLit ? lime : scanning ? '#C8FF2E' : '#000000'}
            emissiveIntensity={coreLit ? 1.5 : scanning ? 0.35 : 0}
            metalness={0.4}
            roughness={0.2}
          />
        </mesh>
        <mesh position={[0, 0, 0.13]}>
          <boxGeometry args={[0.07, 0.24, 0.05]} />
          <meshStandardMaterial
            color={coreLit ? lime : metalSilver}
            emissive={coreLit ? lime : '#000000'}
            emissiveIntensity={coreLit ? 1.1 : 0}
            metalness={0.7}
            roughness={0.2}
          />
        </mesh>
      </group>
    </group>
  );
};

export const BlindVault3D: React.FC<BlindVault3DProps> = ({ stage, isDark }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setVisible(true);
      },
      { rootMargin: '180px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const fallback = (
    <div className="flex h-full w-full items-center justify-center font-mono text-xs uppercase tracking-widest text-lime-700 dark:text-[#C8FF2E]">
      Vault: {stage}
    </div>
  );

  return (
    <div ref={hostRef} className="h-[220px] w-full cursor-grab active:cursor-grabbing">
      {visible ? (
        <VaultErrorBoundary fallback={fallback}>
          <Canvas
            dpr={[1, 2]}
            camera={{ position: [0, 0, 4.15], fov: 38 }}
            gl={{ antialias: true, alpha: true }}
          >
            <Suspense fallback={null}>
              <ambientLight intensity={isDark ? 0.55 : 0.85} />
              <directionalLight position={[4, 5, 5]} intensity={1.5} color="#ffffff" />
              <directionalLight position={[-4, -3, 2]} intensity={0.7} color="#C8FF2E" />
              <Environment resolution={128}>
                <Lightformer
                  form="rect"
                  intensity={2}
                  position={[0, 4, 3]}
                  rotation={[Math.PI / 3, 0, 0]}
                  scale={[6, 3, 1]}
                  color="#ffffff"
                />
                <Lightformer
                  form="rect"
                  intensity={1.2}
                  position={[5, 0, 2]}
                  rotation={[0, -Math.PI / 2, 0]}
                  scale={[4, 2, 1]}
                  color="#C8FF2E"
                />
              </Environment>
              <MechanicalVaultDial stage={stage} isDark={isDark} />
              <OrbitControls enableZoom={false} enablePan={false} enableDamping dampingFactor={0.08} />
            </Suspense>
          </Canvas>
        </VaultErrorBoundary>
      ) : (
        fallback
      )}
    </div>
  );
};
