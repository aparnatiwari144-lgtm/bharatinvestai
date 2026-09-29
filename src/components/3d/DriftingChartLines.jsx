import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const SEGMENTS = 80;

export default function DriftingChartLines() {
  const greenLineRef = useRef();
  const redLineRef = useRef();

  // Create initial points for green and red waveforms
  const { greenPoints, redPoints } = useMemo(() => {
    const gPts = [];
    const rPts = [];
    for (let i = 0; i <= SEGMENTS; i++) {
      const x = (i / SEGMENTS) * 36 - 18;
      gPts.push(new THREE.Vector3(x, 0, 0));
      rPts.push(new THREE.Vector3(x, 0, 0));
    }
    return { greenPoints: gPts, redPoints: rPts };
  }, []);

  const greenGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry().setFromPoints(greenPoints);
    return geo;
  }, [greenPoints]);

  const redGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry().setFromPoints(redPoints);
    return geo;
  }, [redPoints]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    if (greenLineRef.current) {
      const pos = greenLineRef.current.geometry.attributes.position;
      for (let i = 0; i <= SEGMENTS; i++) {
        const x = (i / SEGMENTS) * 36 - 18;
        // Heartbeat / EKG wave equation
        const pulse = Math.sin(x * 0.4 + t * 2.2) * 0.8 + Math.cos(x * 0.8 - t * 1.5) * 0.4;
        const ekgSpike = Math.exp(-Math.pow((x + 2 + Math.sin(t * 1.8) * 6), 2) / 1.5) * 2.4;
        const y = pulse + ekgSpike + 1.2;
        const z = -6 + Math.sin(x * 0.2 + t) * 1.2;
        pos.setXYZ(i, x, y, z);
      }
      pos.needsUpdate = true;
    }

    if (redLineRef.current) {
      const pos = redLineRef.current.geometry.attributes.position;
      for (let i = 0; i <= SEGMENTS; i++) {
        const x = (i / SEGMENTS) * 36 - 18;
        // Counter heartbeat wave equation
        const pulse = Math.cos(x * 0.35 - t * 1.8) * 0.7 - Math.sin(x * 0.6 + t * 1.2) * 0.35;
        const ekgDrop = -Math.exp(-Math.pow((x - 4 + Math.cos(t * 1.4) * 5), 2) / 1.8) * 2.1;
        const y = pulse + ekgDrop - 1.8;
        const z = -9 + Math.cos(x * 0.25 - t * 0.8) * 1.5;
        pos.setXYZ(i, x, y, z);
      }
      pos.needsUpdate = true;
    }
  });

  return (
    <group position={[0, 0, 0]}>
      {/* Green Bull Trend Line */}
      <line ref={greenLineRef} geometry={greenGeo}>
        <lineBasicMaterial
          color="#22C55E"
          linewidth={2}
          transparent
          opacity={0.8}
          blending={THREE.AdditiveBlending}
        />
      </line>

      {/* Red Correction Trend Line */}
      <line ref={redLineRef} geometry={redGeo}>
        <lineBasicMaterial
          color="#E11D2E"
          linewidth={2}
          transparent
          opacity={0.65}
          blending={THREE.AdditiveBlending}
        />
      </line>
    </group>
  );
}
