import { useRef, useState } from 'react';
import { motion, useSpring } from 'framer-motion';
import { Link } from 'react-router-dom';

export default function MagneticButton({
  children,
  to,
  onClick,
  className = '',
  variant = 'primary', // 'primary' | 'secondary' | 'ghost'
  strength = 0.25,
}) {
  const ref = useRef(null);
  const [isHovered, setIsHovered] = useState(false);

  const x = useSpring(0, { damping: 15, stiffness: 180 });
  const y = useSpring(0, { damping: 15, stiffness: 180 });

  const handleMouseMove = (e) => {
    if (!ref.current) return;
    const { left, top, width, height } = ref.current.getBoundingClientRect();
    const centerX = left + width / 2;
    const centerY = top + height / 2;
    const distanceX = (e.clientX - centerX) * strength;
    const distanceY = (e.clientY - centerY) * strength;

    x.set(distanceX);
    y.set(distanceY);
  };

  const handleMouseEnter = () => setIsHovered(true);
  const handleMouseLeave = () => {
    setIsHovered(false);
    x.set(0);
    y.set(0);
  };

  const variantStyles = {
    primary:
      'bg-brand-red text-white border border-brand-red shadow-[0_0_25px_var(--primary-glow)] hover:shadow-[0_0_40px_var(--primary-glow)] hover:brightness-110',
    secondary:
      'bg-brand-card/80 text-text-primary border border-brand-border hover:border-brand-border-hover hover:bg-brand-card hover:shadow-[0_0_25px_var(--primary-glow)]',
    ghost:
      'bg-transparent text-text-secondary hover:text-text-primary border border-transparent hover:border-brand-border',
  };

  const Component = to ? Link : motion.button;
  const props = to
    ? { to, onClick }
    : { onClick, whileTap: { scale: 0.96 } };

  return (
    <motion.div
      ref={ref}
      style={{ x, y }}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className="inline-block will-change-transform"
    >
      <Component
        {...props}
        className={`relative inline-flex items-center justify-center gap-2.5 rounded-xl px-7 py-3.5 font-heading text-base font-bold uppercase tracking-wider transition-all duration-300 ${variantStyles[variant] || variantStyles.primary} ${className}`}
      >
        {/* Glow border ring */}
        <span
          className="pointer-events-none absolute -inset-[1px] rounded-xl opacity-0 transition-opacity duration-300"
          style={{
            opacity: isHovered ? 1 : 0,
            boxShadow: variant === 'primary' ? '0 0 25px rgba(225, 29, 46, 0.6)' : '0 0 15px rgba(255, 255, 255, 0.1)',
          }}
        />
        <span className="relative z-10 flex items-center gap-2">{children}</span>
      </Component>
    </motion.div>
  );
}
