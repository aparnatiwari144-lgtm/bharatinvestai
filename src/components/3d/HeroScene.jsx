import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import CandlestickTerrain from './CandlestickTerrain.jsx';
import TrendRibbon from './TrendRibbon.jsx';
import DriftingChartLines from './DriftingChartLines.jsx';
import FloatingMarketGrid from './FloatingMarketGrid.jsx';
import WebGLErrorBoundary from './WebGLErrorBoundary.jsx';

function CameraRig() {
  const target = useRef(new THREE.Vector3(0, 0, 0));

  useFrame((state) => {
    const { pointer, camera } = state;

    // Mouse parallax target from Fiber pointer (-1 to 1)
    const targetX = pointer.x * 2.8;
    const targetY = pointer.y * 1.5;

    // Scroll offset target
    const scrollY = typeof window !== 'undefined' ? window.scrollY || 0 : 0;
    const scrollFactor = Math.min(scrollY * 0.0025, 3.5);

    // Smooth lerp camera position
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, targetX, 0.05);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, 1.2 + targetY - scrollFactor, 0.05);
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, 9.5 - scrollFactor * 0.6, 0.05);

    // Smooth lerp camera lookAt
    target.current.x = THREE.MathUtils.lerp(target.current.x, targetX * 0.25, 0.05);
    target.current.y = THREE.MathUtils.lerp(target.current.y, targetY * 0.25 - scrollFactor * 0.4, 0.05);
    camera.lookAt(target.current);
  });

  return null;
}

export default function HeroScene() {
  return (
    <WebGLErrorBoundary>
      <div className="absolute inset-0 h-full w-full pointer-events-none select-none overflow-hidden">
        <Canvas
          camera={{ position: [0, 1.2, 9.5], fov: 52 }}
          dpr={[1, 1.5]}
          gl={{
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance',
            stencil: false,
          }}
          onCreated={({ gl }) => {
            gl.setClearColor(0x000000, 0);
          }}
        >
          {/* Ambient & Directional Lighting for 3D depth */}
          <ambientLight intensity={0.4} />
          <directionalLight position={[10, 15, 10]} intensity={1.2} color="#ffffff" />
          <pointLight position={[-10, 5, -5]} intensity={2.5} color="#E11D2E" distance={30} />
          <pointLight position={[10, -2, 5]} intensity={3.5} color="#22C55E" distance={30} />

          {/* Camera Parallax Controller */}
          <CameraRig />

          {/* 3D Scene Layers */}
          <CandlestickTerrain />
          <TrendRibbon />
          <DriftingChartLines />
          <FloatingMarketGrid />
        </Canvas>
      </div>
    </WebGLErrorBoundary>
  );
}
