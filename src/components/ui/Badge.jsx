export default function Badge({ children, variant = 'default', className = '' }) {
  const variants = {
    default: 'bg-brand-border text-text-secondary',
    success: 'bg-success-bg text-success',
    danger: 'bg-danger-bg text-danger',
    brand: 'bg-brand-red/15 text-brand-red',
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold ${variants[variant] || variants.default} ${className}`}
    >
      {children}
    </span>
  );
}
