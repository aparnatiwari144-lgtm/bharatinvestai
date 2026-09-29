import { useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const ROWS = 20;
const COLS = 26;
const COUNT = ROWS * COLS;
const SPACING_X = 1.35;
const SPACING_Z = 1.35;

export default function CandlestickTerrain() {
  const meshRef = useRef();
  const wicksRef = useRef();

  // Create temporary objects for instance matrix calculations
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const dummyWick = useMemo(() => new THREE.Object3D(), []);

  // Pre-generate grid data: seed, color bias, isGreen
  const gridData = useMemo(() => {
    const data = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const x = (c - COLS / 2) * SPACING_X;
        const z = (r - ROWS / 2) * SPACING_Z;
        // Bias towards green in the center and right for bull market aesthetic
        const bullBias = Math.sin(c / 4) + Math.cos(r / 3);
        const isGreen = Math.random() > 0.42 || bullBias > 0.2;
        const baseHeight = 0.6 + Math.random() * 1.6;
        const phase = Math.random() * Math.PI * 2;
        const freq = 0.8 + Math.random() * 0.6;
        data.push({ x, z, isGreen, baseHeight, phase, freq, r, c });
      }
    }
    return data;
  }, []);

  // Set instance colors once on mount
  useEffect(() => {
    if (!meshRef.current || !wicksRef.current) return;

    const colorGreen = new THREE.Color('#22C55E');
    const colorRed = new THREE.Color('#E11D2E');
    const colorWickGreen = new THREE.Color('#4ADE80');
    const colorWickRed = new THREE.Color('#F87171');

    gridData.forEach((item, i) => {
      meshRef.current.setColorAt(i, item.isGreen ? colorGreen : colorRed);
      wicksRef.current.setColorAt(i, item.isGreen ? colorWickGreen : colorWickRed);
    });

    meshRef.current.instanceColor.needsUpdate = true;
    wicksRef.current.instanceColor.needsUpdate = true;
  }, [gridData]);

  // Animate the rolling terrain in useFrame
  useFrame(({ clock }) => {
    if (!meshRef.current || !wicksRef.current) return;
    const t = clock.getElapsedTime() * 0.9;

    for (let i = 0; i < COUNT; i++) {
      const item = gridData[i];

      // Rolling undulating wave calculation based on spatial coordinates & time
      const wave = Math.sin(item.x * 0.25 + t) * Math.cos(item.z * 0.25 + t * 0.8);
      const microWave = Math.sin(t * item.freq + item.phase) * 0.25;
      const height = Math.max(0.3, item.baseHeight + wave * 0.9 + microWave);
      const yPos = wave * 0.8 - 2.5;

      // Position Candlestick Body (Box)
      dummy.position.set(item.x, yPos + height / 2, item.z);
      dummy.scale.set(0.65, height, 0.65);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);

      // Position Candlestick Wick (Thin Cylinder / line through candle)
      const wickHeight = height * 1.65;
      dummyWick.position.set(item.x, yPos + height / 2, item.z);
      dummyWick.scale.set(0.12, wickHeight, 0.12);
      dummyWick.updateMatrix();
      wicksRef.current.setMatrixAt(i, dummyWick.matrix);
    }

    meshRef.current.instanceMatrix.needsUpdate = true;
    wicksRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group position={[0, -1.8, -12]} rotation={[0.42, -0.22, 0.08]}>
      {/* Candlestick Wicks (Thin center rods) */}
      <instancedMesh
        ref={wicksRef}
        args={[null, null, COUNT]}
        frustumCulled={false}
      >
        <cylinderGeometry args={[0.08, 0.08, 1, 6]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>

      {/* Candlestick Bodies (Glowing boxes) */}
      <instancedMesh
        ref={meshRef}
        args={[null, null, COUNT]}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          roughness={0.25}
          metalness={0.8}
          emissive="#111111"
          emissiveIntensity={0.3}
          toneMapped={false}
        />
      </instancedMesh>
    </group>
  );
}
