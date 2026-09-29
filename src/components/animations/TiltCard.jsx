import { useRef, useState, useCallback } from 'react';
import { motion, useSpring } from 'framer-motion';

export default function TiltCard({
  children,
  className = '',
  maxTilt = 12,
  glare = true,
  edgeColor = 'rgba(225, 29, 46, 0.45)',
  onClick,
}) {
  const cardRef = useRef(null);
  const [isHovered, setIsHovered] = useState(false);
  const [mousePos, setMousePos] = useState({ x: 50, y: 50 });

  const rotateX = useSpring(0, { damping: 25, stiffness: 220 });
  const rotateY = useSpring(0, { damping: 25, stiffness: 220 });

  const handleMouseMove = useCallback((e) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;

    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const xPct = (mouseX / width) * 100;
    const yPct = (mouseY / height) * 100;
    setMousePos({ x: xPct, y: yPct });

    const xOffset = (mouseX / width) - 0.5;
    const yOffset = (mouseY / height) - 0.5;

    rotateX.set(-yOffset * maxTilt);
    rotateY.set(xOffset * maxTilt);
  }, [maxTilt, rotateX, rotateY]);

  const handleMouseEnter = () => setIsHovered(true);
  const handleMouseLeave = () => {
    setIsHovered(false);
    rotateX.set(0);
    rotateY.set(0);
  };

  return (
    <motion.div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={onClick}
      style={{
        rotateX,
        rotateY,
        transformStyle: 'preserve-3d',
      }}
      className={`tilt-card relative rounded-2xl transition-shadow duration-300 will-change-transform ${className}`}
    >
      {/* Dynamic Cursor-following Edge Light / Spotlight */}
      <div
        className="pointer-events-none absolute -inset-px rounded-2xl opacity-0 transition-opacity duration-300"
        style={{
          opacity: isHovered ? 1 : 0,
          background: `radial-gradient(400px circle at ${mousePos.x}% ${mousePos.y}%, ${edgeColor}, transparent 60%)`,
        }}
      />

      {/* Subtle Inner Glare */}
      {glare && (
        <div
          className="pointer-events-none absolute inset-0 rounded-2xl opacity-0 transition-opacity duration-300"
          style={{
            opacity: isHovered ? 0.08 : 0,
            background: `radial-gradient(circle at ${mousePos.x}% ${mousePos.y}%, rgba(255, 255, 255, 0.8), transparent 70%)`,
          }}
        />
      )}

      {/* Card Content with 3D Depth */}
      <div style={{ transform: 'translateZ(20px)' }} className="relative z-10 h-full w-full">
        {children}
      </div>
    </motion.div>
  );
}
