import { useRef, useState } from 'react';
import { motion, useSpring } from 'framer-motion';

export default function Card({
  children,
  className = '',
  hover = true,
  interactiveTilt = true,
  topAccent = false,
  accentColor = 'var(--primary)',
  ...props
}) {
  const cardRef = useRef(null);
  const [isHovered, setIsHovered] = useState(false);

  // Smooth springs for tilt
  const rotateX = useSpring(0, { stiffness: 260, damping: 24 });
  const rotateY = useSpring(0, { stiffness: 260, damping: 24 });

  const handleMouseMove = (e) => {
    if (!interactiveTilt || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    const mouseX = e.clientX - centerX;
    const mouseY = e.clientY - centerY;

    // Subtle tilt: max 6 degrees
    const rX = -(mouseY / (rect.height / 2)) * 5;
    const rY = (mouseX / (rect.width / 2)) * 5;

    rotateX.set(rX);
    rotateY.set(rY);
  };

  const handleMouseEnter = () => {
    setIsHovered(true);
  };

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
      style={interactiveTilt ? { rotateX, rotateY, transformPerspective: 1000 } : {}}
      className={`group relative overflow-hidden rounded-[20px] border border-brand-border/70 bg-brand-card/80 p-5 backdrop-blur-2xl transition-all duration-300 ${
        hover
          ? 'hover:-translate-y-1.5 hover:border-brand-border-hover hover:bg-brand-card/95 hover:shadow-[0_15px_45px_-12px_var(--primary-glow)]'
          : ''
      } ${className}`}
      {...props}
    >
      {/* Top Accent Gradient Border */}
      {topAccent && (
        <div
          className="absolute top-0 left-0 right-0 h-[2.5px] rounded-t-[20px]"
          style={{
            background: `linear-gradient(90deg, transparent, ${accentColor}, transparent)`,
          }}
        />
      )}

      {/* Animated Shine Sweep on Hover */}
      <div
        className="pointer-events-none absolute -inset-full w-[250%] h-[200%] -translate-x-[200%] skew-x-[-25deg] bg-gradient-to-r from-transparent via-white/[0.07] to-transparent transition-transform duration-1000 ease-out group-hover:translate-x-[200%]"
        aria-hidden="true"
      />

      {/* Card Content */}
      <div className="relative z-10">{children}</div>
    </motion.div>
  );
}
