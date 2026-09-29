import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const ALLOCATIONS = [
  { name: 'Energy & Petrochem', pct: 0.28, color: '#E11D2E', start: 0 },
  { name: 'Technology & Cloud', pct: 0.32, color: '#22C55E', start: 0.28 },
  { name: 'Banking & Financials', pct: 0.24, color: '#38BDF8', start: 0.60 },
  { name: 'FMCG & Consumer', pct: 0.16, color: '#F59E0B', start: 0.84 },
];

export default function PortfolioDonut3D() {
  const groupRef = useRef();

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const t = clock.getElapsedTime();
    groupRef.current.rotation.y = t * 0.35;
    groupRef.current.rotation.x = Math.sin(t * 0.25) * 0.15 + 0.35; // tilt forward for isometric view
  });

  return (
    <group ref={groupRef} position={[0, 0, 0]}>
      {ALLOCATIONS.map((item, idx) => {
        const startAngle = item.start * Math.PI * 2;
        const length = item.pct * Math.PI * 2 * 0.94; // slight gap between sectors

        return (
          <group key={item.name} rotation={[0, 0, startAngle]}>
            <mesh position={[0, 0, idx * 0.08]}>
              <ringGeometry args={[1.5, 2.5, 32, 1, 0, length]} />
              <meshStandardMaterial
                color={item.color}
                emissive={item.color}
                emissiveIntensity={0.65}
                roughness={0.25}
                metalness={0.8}
                side={THREE.DoubleSide}
                toneMapped={false}
              />
            </mesh>

            {/* Extrusion / 3D depth cylinder arc */}
            <mesh position={[0, 0, -0.2]}>
              <ringGeometry args={[1.5, 2.5, 32, 1, 0, length]} />
              <meshBasicMaterial
                color={item.color}
                side={THREE.DoubleSide}
                transparent
                opacity={0.3}
              />
            </mesh>
          </group>
        );
      })}

      {/* Center 3D Floating Sphere */}
      <mesh position={[0, 0, 0]}>
        <sphereGeometry args={[0.9, 24, 24]} />
        <meshStandardMaterial
          color="#050505"
          emissive="#E11D2E"
          emissiveIntensity={0.2}
          roughness={0.4}
          metalness={0.9}
        />
      </mesh>
    </group>
  );
}
