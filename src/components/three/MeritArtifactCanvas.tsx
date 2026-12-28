import React, { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Float, Lightformer, OrbitControls, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

export interface MeritArtifactCanvasProps {
  mode: 'candidate' | 'company';
  isDark: boolean;
  flipped: boolean;
  bugSolved: boolean;
  weights: { assignment: number; quiz: number; oa: number };
  shortlistLocked: boolean;
  onCardClick?: () => void;
}

class WebGLErrorBoundary extends Component<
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

/**
 * Mode A: Candidate Tactile Blind Pass Hardware Keycard
 * Brushed obsidian aluminum + titanium rim + smoked glass visor + rear tactile score bars
 */
const CandidateBlindPassMesh: React.FC<{
  flipped: boolean;
  bugSolved: boolean;
  isDark: boolean;
  onCardClick?: () => void;
}> = ({ flipped, bugSolved, isDark, onCardClick }) => {
  const groupRef = useRef<THREE.Group>(null);
  const visorRef = useRef<THREE.Mesh>(null);
  const pulseRef = useRef<THREE.Mesh>(null);

  const scoreBars = useMemo(
    () => [
      { x: -0.9, h: 0.72, active: true },
      { x: -0.3, h: bugSolved ? 0.96 : 0.62, active: bugSolved },
      { x: 0.3, h: 0.84, active: true },
      { x: 0.9, h: bugSolved ? 0.9 : 0.45, active: bugSolved },
    ],
    [bugSolved]
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    if (groupRef.current) {
      const targetRotY = flipped ? Math.PI : 0;
      const pointerTiltX = -state.pointer.y * 0.16;
      const pointerTiltY = state.pointer.x * 0.22;
      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y,
        targetRotY + pointerTiltY,
        dt * 5.2
      );
      groupRef.current.rotation.x = THREE.MathUtils.lerp(
        groupRef.current.rotation.x,
        pointerTiltX,
        dt * 5.2
      );
    }
    if (visorRef.current) {
      const targetX = bugSolved ? 0.48 : 0;
      visorRef.current.position.x = THREE.MathUtils.lerp(visorRef.current.position.x, targetX, dt * 4.5);
    }
    if (pulseRef.current) {
      const s = bugSolved ? 1 + Math.sin(state.clock.elapsedTime * 3.5) * 0.08 : 1;
      pulseRef.current.scale.set(s, s, 1);
    }
  });

  const bodyColor = isDark ? '#14171c' : '#1e222a';
  const rimColor = isDark ? '#d4d8e0' : '#c4c9d2';
  const accentColor = '#C8FF2E';

  return (
    <Float speed={1.8} rotationIntensity={0.14} floatIntensity={0.28}>
      <group
        ref={groupRef}
        onClick={(e) => {
          e.stopPropagation();
          onCardClick?.();
        }}
      >
        {/* Brushed Titanium Outer Perimeter Frame */}
        <RoundedBox args={[3.14, 1.98, 0.11]} radius={0.14} smoothness={4}>
          <meshStandardMaterial color={rimColor} metalness={0.92} roughness={0.22} />
        </RoundedBox>

        {/* Matte Anodized Obsidian Core Chassis */}
        <RoundedBox args={[3.02, 1.86, 0.14]} radius={0.12} smoothness={4}>
          <meshStandardMaterial color={bodyColor} metalness={0.55} roughness={0.38} />
        </RoundedBox>

        {/* FRONT FACE: Blind Identity Shield */}
        <group position={[0, 0, 0.08]}>
          {/* Machined Top Grip Channels */}
          {[-0.85, -0.45, -0.05].map((x) => (
            <mesh key={x} position={[x, 0.62, 0.005]}>
              <boxGeometry args={[0.3, 0.045, 0.02]} />
              <meshStandardMaterial color="#525866" metalness={0.8} roughness={0.3} />
            </mesh>
          ))}

          {/* Surgical Lime Active Status LED */}
          <mesh ref={pulseRef} position={[1.15, 0.62, 0.01]}>
            <cylinderGeometry args={[0.065, 0.065, 0.03, 24]} />
            <meshStandardMaterial
              color={bugSolved ? accentColor : '#9ca3af'}
              emissive={bugSolved ? accentColor : '#4b5563'}
              emissiveIntensity={bugSolved ? 1.8 : 0.35}
              metalness={0.2}
              roughness={0.2}
            />
          </mesh>

          {/* Sliding Smoked-Glass Privacy Visor Shield */}
          <RoundedBox
            ref={visorRef}
            args={[1.65, 0.62, 0.045]}
            radius={0.06}
            smoothness={3}
            position={[0, 0.04, 0.035]}
          >
            <meshPhysicalMaterial
              color={isDark ? '#2c313b' : '#3a414e'}
              metalness={0.15}
              roughness={0.12}
              transmission={0.58}
              thickness={0.4}
              ior={1.45}
            />
          </RoundedBox>

          {/* Underlying Verified Core Bar Revealed When Visor Slides */}
          <RoundedBox args={[1.3, 0.24, 0.02]} radius={0.04} smoothness={2} position={[-0.2, 0.04, 0.005]}>
            <meshStandardMaterial
              color={bugSolved ? accentColor : '#8e95a3'}
              emissive={bugSolved ? accentColor : '#000000'}
              emissiveIntensity={bugSolved ? 0.65 : 0}
              metalness={0.4}
              roughness={0.35}
            />
          </RoundedBox>

          {/* 4 Machined Stage Progress Pips Along Bottom */}
          {[-0.9, -0.3, 0.3, 0.9].map((x, idx) => {
            const lit = idx === 0 || (idx === 1 && bugSolved);
            return (
              <RoundedBox
                key={x}
                args={[0.45, 0.09, 0.025]}
                radius={0.02}
                smoothness={2}
                position={[x, -0.62, 0.01]}
              >
                <meshStandardMaterial
                  color={lit ? accentColor : '#3a404c'}
                  emissive={lit ? accentColor : '#000000'}
                  emissiveIntensity={lit ? 0.9 : 0}
                  metalness={0.5}
                  roughness={0.3}
                />
              </RoundedBox>
            );
          })}
        </group>

        {/* BACK FACE: Raised Tactile Skill Signal Barometer */}
        <group position={[0, 0, -0.08]} rotation={[0, Math.PI, 0]}>
          <RoundedBox args={[2.55, 1.38, 0.02]} radius={0.08} smoothness={3} position={[0, 0, 0]}>
            <meshStandardMaterial color="#0e1014" metalness={0.4} roughness={0.5} />
          </RoundedBox>
          {scoreBars.map((bar, i) => (
            <group key={i} position={[bar.x, -0.5 + bar.h / 2, 0.04]}>
              <RoundedBox args={[0.34, bar.h, 0.08]} radius={0.04} smoothness={3}>
                <meshStandardMaterial
                  color={bar.active ? accentColor : '#9ca3af'}
                  emissive={bar.active ? accentColor : '#000000'}
                  emissiveIntensity={bar.active ? 0.45 : 0}
                  metalness={0.65}
                  roughness={0.25}
                />
              </RoundedBox>
            </group>
          ))}
        </group>
      </group>
    </Float>
  );
};

/**
 * Mode B: Company Precision Rubric Calibration Plinth
 * 3 live animated machined barometer columns driven by the rubric sliders + rotating Shortlist Lock gimbal
 */
const CompanyCalibrationPlinth: React.FC<{
  weights: { assignment: number; quiz: number; oa: number };
  shortlistLocked: boolean;
  isDark: boolean;
}> = ({ weights, shortlistLocked, isDark }) => {
  const plinthRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const col1Ref = useRef<THREE.Mesh>(null);
  const col2Ref = useRef<THREE.Mesh>(null);
  const col3Ref = useRef<THREE.Mesh>(null);
  const lockCoreRef = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    if (plinthRef.current) {
      plinthRef.current.rotation.y = THREE.MathUtils.lerp(
        plinthRef.current.rotation.y,
        -0.32 + state.pointer.x * 0.28,
        dt * 4
      );
      plinthRef.current.rotation.x = THREE.MathUtils.lerp(
        plinthRef.current.rotation.x,
        0.18 - state.pointer.y * 0.14,
        dt * 4
      );
    }

    const total = Math.max(1, weights.assignment + weights.quiz + weights.oa);
    const h1 = Math.max(0.35, (weights.assignment / total) * 2.5);
    const h2 = Math.max(0.35, (weights.quiz / total) * 2.5);
    const h3 = Math.max(0.35, (weights.oa / total) * 2.5);

    if (col1Ref.current) {
      col1Ref.current.scale.y = THREE.MathUtils.lerp(col1Ref.current.scale.y, h1, dt * 6);
      col1Ref.current.position.y = -0.75 + col1Ref.current.scale.y * 0.5;
    }
    if (col2Ref.current) {
      col2Ref.current.scale.y = THREE.MathUtils.lerp(col2Ref.current.scale.y, h2, dt * 6);
      col2Ref.current.position.y = -0.75 + col2Ref.current.scale.y * 0.5;
    }
    if (col3Ref.current) {
      col3Ref.current.scale.y = THREE.MathUtils.lerp(col3Ref.current.scale.y, h3, dt * 6);
      col3Ref.current.position.y = -0.75 + col3Ref.current.scale.y * 0.5;
    }
    if (ringRef.current) {
      const targetZRot = shortlistLocked ? Math.PI / 2 : 0.18;
      ringRef.current.rotation.z = THREE.MathUtils.lerp(ringRef.current.rotation.z, targetZRot, dt * 4.5);
      ringRef.current.rotation.x = Math.PI / 2 + Math.sin(state.clock.elapsedTime * 0.8) * 0.08;
    }
    if (lockCoreRef.current) {
      const targetY = shortlistLocked ? 1.18 : 0.92;
      lockCoreRef.current.position.y = THREE.MathUtils.lerp(lockCoreRef.current.position.y, targetY, dt * 5);
      lockCoreRef.current.rotation.y += dt * (shortlistLocked ? 1.4 : 0.35);
    }
  });

  const baseColor = isDark ? '#15181e' : '#232832';
  const silverColor = isDark ? '#d8dce3' : '#b8bec9';
  const accentColor = '#C8FF2E';

  return (
    <Float speed={1.5} rotationIntensity={0.08} floatIntensity={0.2}>
      <group ref={plinthRef} position={[0, -0.1, 0]}>
        {/* Heavy Machined Base Plinth */}
        <RoundedBox args={[3.0, 0.24, 1.55]} radius={0.08} smoothness={4} position={[0, -0.88, 0]}>
          <meshStandardMaterial color={baseColor} metalness={0.75} roughness={0.32} />
        </RoundedBox>
        <RoundedBox args={[2.86, 0.05, 1.42]} radius={0.02} smoothness={2} position={[0, -0.75, 0]}>
          <meshStandardMaterial color={silverColor} metalness={0.9} roughness={0.22} />
        </RoundedBox>

        {/* Column 1: Practical Assignment Rubric Bar */}
        <mesh ref={col1Ref} position={[-0.85, -0.25, 0]}>
          <boxGeometry args={[0.52, 1, 0.52]} />
          <meshStandardMaterial color={silverColor} metalness={0.85} roughness={0.2} />
        </mesh>

        {/* Column 2: 6-Format Quiz Signal Bar (Lime Accented) */}
        <mesh ref={col2Ref} position={[0, -0.25, 0]}>
          <boxGeometry args={[0.52, 1, 0.52]} />
          <meshStandardMaterial
            color={accentColor}
            emissive={accentColor}
            emissiveIntensity={shortlistLocked ? 0.75 : 0.3}
            metalness={0.45}
            roughness={0.28}
          />
        </mesh>

        {/* Column 3: Timed Coding OA Bar */}
        <mesh ref={col3Ref} position={[0.85, -0.25, 0]}>
          <boxGeometry args={[0.52, 1, 0.52]} />
          <meshStandardMaterial color="#525866" metalness={0.78} roughness={0.26} />
        </mesh>

        {/* Outer Precision Gimbal Calibration Ring */}
        <mesh ref={ringRef} position={[0, 0.2, 0]}>
          <torusGeometry args={[1.82, 0.032, 16, 72]} />
          <meshStandardMaterial
            color={shortlistLocked ? accentColor : silverColor}
            emissive={shortlistLocked ? accentColor : '#000000'}
            emissiveIntensity={shortlistLocked ? 0.5 : 0}
            metalness={0.9}
            roughness={0.2}
          />
        </mesh>

        {/* Floating Shortlist Lock Jewel Above Columns */}
        <mesh ref={lockCoreRef} position={[0, 0.92, 0]}>
          <octahedronGeometry args={[0.18, 0]} />
          <meshStandardMaterial
            color={shortlistLocked ? accentColor : silverColor}
            emissive={shortlistLocked ? accentColor : '#000000'}
            emissiveIntensity={shortlistLocked ? 1.2 : 0.1}
            metalness={0.85}
            roughness={0.18}
          />
        </mesh>
      </group>
    </Float>
  );
};

export const MeritArtifactCanvas: React.FC<MeritArtifactCanvasProps> = (props) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setInView(true);
      },
      { rootMargin: '200px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const fallback = (
    <div className="flex h-full w-full flex-col items-center justify-center rounded-xl border border-line-subtle/15 bg-bg-secondary p-6 text-center">
      <p className="font-mono text-xs uppercase tracking-widest text-lime-700 dark:text-[#C8FF2E]">
        {props.mode === 'candidate' ? 'MI-AP-1048 • BLIND PASS' : 'RUBRIC CALIBRATION ENGINE'}
      </p>
      <p className="mt-2 text-xs text-text-muted">Interactive 3D view ready on WebGL browsers.</p>
    </div>
  );

  return (
    <div ref={containerRef} className="relative h-[320px] w-full cursor-grab active:cursor-grabbing sm:h-[380px]">
      {inView ? (
        <WebGLErrorBoundary fallback={fallback}>
          <Canvas
            dpr={[1, 2]}
            camera={{ position: [0, 0.25, 5.1], fov: 38 }}
            gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          >
            <Suspense fallback={null}>
              <ambientLight intensity={props.isDark ? 0.55 : 0.85} />
              <directionalLight position={[5, 6, 5]} intensity={props.isDark ? 1.4 : 1.7} color="#ffffff" />
              <directionalLight position={[-5, -2, -4]} intensity={0.65} color="#C8FF2E" />

              {/* 100% local procedural studio softboxes (zero external CDN HDR requests) */}
              <Environment resolution={256}>
                <Lightformer
                  form="rect"
                  intensity={2.2}
                  position={[0, 5, 3]}
                  rotation={[Math.PI / 2.6, 0, 0]}
                  scale={[8, 4, 1]}
                  color="#ffffff"
                />
                <Lightformer
                  form="rect"
                  intensity={1.4}
                  position={[-6, 1, 2]}
                  rotation={[0, Math.PI / 2, 0]}
                  scale={[6, 3, 1]}
                  color="#e5e7eb"
                />
                <Lightformer
                  form="rect"
                  intensity={1.6}
                  position={[6, -1, 2]}
                  rotation={[0, -Math.PI / 2, 0]}
                  scale={[5, 2, 1]}
                  color="#C8FF2E"
                />
              </Environment>

              {props.mode === 'candidate' ? (
                <CandidateBlindPassMesh
                  flipped={props.flipped}
                  bugSolved={props.bugSolved}
                  isDark={props.isDark}
                  onCardClick={props.onCardClick}
                />
              ) : (
                <CompanyCalibrationPlinth
                  weights={props.weights}
                  shortlistLocked={props.shortlistLocked}
                  isDark={props.isDark}
                />
              )}

              <ContactShadows
                position={[0, -1.48, 0]}
                opacity={props.isDark ? 0.45 : 0.25}
                scale={7}
                blur={2.4}
                far={3.2}
              />

              <OrbitControls
                enableZoom={false}
                enablePan={false}
                dampingFactor={0.07}
                enableDamping
                minPolarAngle={Math.PI / 3.2}
                maxPolarAngle={Math.PI / 1.7}
              />
            </Suspense>
          </Canvas>
        </WebGLErrorBoundary>
      ) : (
        fallback
      )}
    </div>
  );
};
