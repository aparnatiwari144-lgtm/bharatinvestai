import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export default function TrendRibbon() {
  const meshRef = useRef();
  const glowMeshRef = useRef();
  const headRef = useRef();

  // Create an upward curving spline representing an institutional bull trend
  const curve = useMemo(() => {
    const points = [
      new THREE.Vector3(-14, -6, -18),
      new THREE.Vector3(-8, -4, -12),
      new THREE.Vector3(-3, -2.5, -8),
      new THREE.Vector3(2, -0.5, -4),
      new THREE.Vector3(7, 2.2, -1),
      new THREE.Vector3(12, 5.0, 3),
      new THREE.Vector3(15, 7.5, 6),
    ];
    return new THREE.CatmullRomCurve3(points);
  }, []);

  const tubeGeo = useMemo(() => new THREE.TubeGeometry(curve, 100, 0.22, 12, false), [curve]);
  const glowTubeGeo = useMemo(() => new THREE.TubeGeometry(curve, 100, 0.45, 8, false), [curve]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (meshRef.current) {
      // Subtle organic breathing oscillation
      meshRef.current.position.y = Math.sin(t * 1.5) * 0.15;
    }
    if (glowMeshRef.current) {
      // Pulsing glow intensity
      glowMeshRef.current.material.opacity = 0.25 + Math.sin(t * 3) * 0.12;
      glowMeshRef.current.position.y = Math.sin(t * 1.5) * 0.15;
    }
    if (headRef.current) {
      // Loop moving light spark along the curve
      const loopProgress = (t * 0.25) % 1;
      const point = curve.getPointAt(loopProgress);
      headRef.current.position.copy(point);
    }
  });

  return (
    <group position={[0, -0.5, -3]}>
      {/* Outer Glow Ribbon */}
      <mesh ref={glowMeshRef} geometry={glowTubeGeo}>
        <meshBasicMaterial
          color="#22C55E"
          transparent
          opacity={0.3}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Core Luminous Green Trend Ribbon */}
      <mesh ref={meshRef} geometry={tubeGeo}>
        <meshStandardMaterial
          color="#4ADE80"
          emissive="#22C55E"
          emissiveIntensity={1.8}
          roughness={0.2}
          metalness={0.6}
          toneMapped={false}
        />
      </mesh>

      {/* Traveling Luminous Pulse / Leading Arrow Core */}
      <mesh ref={headRef}>
        <sphereGeometry args={[0.55, 16, 16]} />
        <meshBasicMaterial
          color="#86EFAC"
          toneMapped={false}
        />
      </mesh>

      {/* Trend Arrow Head at the peak */}
      <mesh position={[14.5, 7.1, 5.5]} rotation={[0, -0.8, -0.7]}>
        <coneGeometry args={[0.8, 1.8, 16]} />
        <meshStandardMaterial
          color="#22C55E"
          emissive="#4ADE80"
          emissiveIntensity={2.5}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}
