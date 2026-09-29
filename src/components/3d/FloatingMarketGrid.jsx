import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text, Float } from '@react-three/drei';

const FLOATING_TILES = [
  { symbol: 'NIFTY 50', val: '24,832.15', chg: '+0.78%', up: true, pos: [-7.5, 3.2, -6], scale: 0.38 },
  { symbol: 'SENSEX', val: '81,455.40', chg: '+0.65%', up: true, pos: [6.8, 3.8, -8], scale: 0.35 },
  { symbol: 'RELIANCE', val: '₹2,948.50', chg: '+1.42%', up: true, pos: [-9.2, -0.8, -5], scale: 0.32 },
  { symbol: 'TCS', val: '₹4,120.00', chg: '+0.95%', up: true, pos: [8.5, -1.2, -6], scale: 0.3 },
  { symbol: 'HDFCBANK', val: '₹1,642.30', chg: '-0.38%', up: false, pos: [-5.8, -3.5, -7], scale: 0.28 },
  { symbol: 'INDIA VIX', val: '13.42', chg: '-2.15%', up: false, pos: [5.2, -3.2, -7], scale: 0.28 },
];

export default function FloatingMarketGrid() {
  const groupRef = useRef();

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const t = clock.getElapsedTime();
    groupRef.current.position.y = Math.sin(t * 0.6) * 0.2;
  });

  return (
    <group ref={groupRef}>
      {FLOATING_TILES.map((tile, idx) => (
        <Float
          key={tile.symbol}
          speed={1.5}
          rotationIntensity={0.2}
          floatIntensity={0.6}
          position={tile.pos}
        >
          <group scale={tile.scale}>
            {/* Background 3D glass plane */}
            <mesh position={[0, 0, -0.05]}>
              <planeGeometry args={[7.2, 2.2]} />
              <meshBasicMaterial
                color="#0A0A0E"
                transparent
                opacity={0.65}
              />
            </mesh>

            {/* Glowing border wireframe */}
            <mesh position={[0, 0, -0.04]}>
              <planeGeometry args={[7.2, 2.2]} />
              <meshBasicMaterial
                color={tile.up ? '#22C55E' : '#E11D2E'}
                wireframe
                transparent
                opacity={0.35}
              />
            </mesh>

            {/* Symbol name */}
            <Text
              position={[-2.8, 0.45, 0.05]}
              fontSize={0.52}
              color="#A1A1AA"
              anchorX="left"
              anchorY="middle"
              font="https://fonts.gstatic.com/s/jetbrainsmono/v18/tDbY2o-flEEny0FZhsfKu5WU4zr3E_ad063nRzCd_1e5.woff"
            >
              {tile.symbol}
            </Text>

            {/* Value */}
            <Text
              position={[-2.8, -0.45, 0.05]}
              fontSize={0.75}
              color="#FFFFFF"
              anchorX="left"
              anchorY="middle"
              font="https://fonts.gstatic.com/s/jetbrainsmono/v18/tDbY2o-flEEny0FZhsfKu5WU4zr3E_ad063nRzCd_1e5.woff"
            >
              {tile.val}
            </Text>

            {/* Change Badge */}
            <Text
              position={[2.8, -0.45, 0.05]}
              fontSize={0.62}
              color={tile.up ? '#4ADE80' : '#F87171'}
              anchorX="right"
              anchorY="middle"
              font="https://fonts.gstatic.com/s/jetbrainsmono/v18/tDbY2o-flEEny0FZhsfKu5WU4zr3E_ad063nRzCd_1e5.woff"
            >
              {tile.chg}
            </Text>
          </group>
        </Float>
      ))}
    </group>
  );
}
