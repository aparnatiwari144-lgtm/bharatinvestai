import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const NODE_COUNT = 64;

export default function NeuralNodeSphere({ activeIndex = 0 }) {
  const sphereGroupRef = useRef();
  const pointsRef = useRef();
  const linesRef = useRef();

  // Generate fibonacci sphere points for even distribution of neural nodes
  const { nodePositions, lineIndices } = useMemo(() => {
    const pos = [];
    const phi = Math.PI * (Math.sqrt(5) - 1); // golden ratio angle

    for (let i = 0; i < NODE_COUNT; i++) {
      const y = 1 - (i / (NODE_COUNT - 1)) * 2; // y goes from 1 to -1
      const radius = Math.sqrt(1 - y * y); // radius at y
      const theta = phi * i;

      const x = Math.cos(theta) * radius * 3.2;
      const z = Math.sin(theta) * radius * 3.2;
      pos.push(new THREE.Vector3(x, y * 3.2, z));
    }

    // Connect close neighbors with synapses / lines
    const indices = [];
    for (let i = 0; i < NODE_COUNT; i++) {
      for (let j = i + 1; j < NODE_COUNT; j++) {
        const dist = pos[i].distanceTo(pos[j]);
        if (dist < 1.9) {
          indices.push(pos[i].x, pos[i].y, pos[i].z);
          indices.push(pos[j].x, pos[j].y, pos[j].z);
        }
      }
    }

    return { nodePositions: pos, lineIndices: new Float32Array(indices) };
  }, []);

  const pointsGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry().setFromPoints(nodePositions);
    return geo;
  }, [nodePositions]);

  const lineGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(lineIndices, 3));
    return geo;
  }, [lineIndices]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (sphereGroupRef.current) {
      sphereGroupRef.current.rotation.y = t * 0.22;
      sphereGroupRef.current.rotation.x = Math.sin(t * 0.15) * 0.2;
    }
  });

  return (
    <group ref={sphereGroupRef}>
      {/* Inner Glowing Core Sphere */}
      <mesh>
        <sphereGeometry args={[2.2, 32, 32]} />
        <meshBasicMaterial
          color="#E11D2E"
          transparent
          opacity={0.08}
          wireframe
        />
      </mesh>

      {/* Neural Synapses / Connecting Lines */}
      <lineSegments geometry={lineGeo}>
        <lineBasicMaterial
          color="#E11D2E"
          transparent
          opacity={0.25}
          blending={THREE.AdditiveBlending}
        />
      </lineSegments>

      {/* Neural Nodes / Points */}
      <points ref={pointsRef} geometry={pointsGeo}>
        <pointsMaterial
          size={0.22}
          color="#FFFFFF"
          transparent
          opacity={0.9}
          blending={THREE.AdditiveBlending}
        />
      </points>

      {/* Pulsing Active Node Highlights */}
      {nodePositions.slice(0, 12).map((pos, idx) => (
        <mesh key={idx} position={pos}>
          <sphereGeometry args={[0.15, 12, 12]} />
          <meshBasicMaterial
            color={idx % 3 === 0 ? '#22C55E' : '#E11D2E'}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  );
}
