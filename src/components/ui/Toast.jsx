import { useState, useEffect } from 'react';
import { CheckCircle, XCircle, X } from 'lucide-react';

/**
 * Simple toast notification component.
 * Usage: <Toast message="Saved!" type="success" onClose={() => {}} />
 * Auto-dismisses after 4 seconds.
 */
export default function Toast({ message, type = 'success', onClose }) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(false);
      setTimeout(onClose, 300); // Wait for fade-out animation
    }, 4000);
    return () => clearTimeout(timer);
  }, [onClose]);

  const styles = {
    success: {
      bg: 'bg-success/10 border-success/30',
      icon: <CheckCircle size={18} className="text-success shrink-0" />,
      text: 'text-success',
    },
    error: {
      bg: 'bg-danger/10 border-danger/30',
      icon: <XCircle size={18} className="text-danger shrink-0" />,
      text: 'text-danger',
    },
  };

  const s = styles[type] || styles.success;

  return (
    <div
      className={`fixed bottom-6 right-6 z-[100] flex items-center gap-3 rounded-xl border px-4 py-3 shadow-xl shadow-black/30 transition-all duration-300 ${
        s.bg
      } ${visible ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'}`}
    >
      {s.icon}
      <span className={`text-sm font-medium ${s.text}`}>{message}</span>
      <button
        onClick={() => {
          setVisible(false);
          setTimeout(onClose, 300);
        }}
        className="ml-2 rounded p-0.5 text-text-muted hover:text-white transition-colors"
      >
        <X size={14} />
      </button>
    </div>
  );
}
