import { useState, useRef, useEffect } from 'react';
import { Palette, Check, Sun, Moon, Sparkles } from 'lucide-react';
import { useTheme, THEMES } from '../../context/ThemeContext.jsx';

export default function ThemeSwitcher() {
  const { theme, setTheme } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  // Close on outside click
  useEffect(() => {
    function handleClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const options = [
    {
      id: THEMES.MIDNIGHT,
      name: 'Midnight Neon',
      description: 'Deep Blue + Cyan/Neon',
      color: '#3B82F6',
      icon: Moon,
    },
    {
      id: THEMES.CRIMSON,
      name: 'Crimson Red',
      description: 'Classic Dark + Crimson',
      color: '#E11D2E',
      icon: Sparkles,
    },
    {
      id: THEMES.LIGHT,
      name: 'Day Trading',
      description: 'Clean High-Contrast Light',
      color: '#2563EB',
      icon: Sun,
    },
  ];

  const currentOption = options.find((o) => o.id === theme) || options[0];
  const IconComponent = currentOption.icon;

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Switch visual theme"
        title={`Theme: ${currentOption.name}`}
        className="flex h-9 w-9 items-center justify-center rounded-xl border border-brand-border bg-brand-card/80 text-text-primary transition-all duration-200 hover:border-brand-border-hover hover:bg-brand-card hover:shadow-[0_0_15px_var(--primary-glow)] focus:outline-none focus:ring-1 focus:ring-brand-border-hover"
      >
        <span
          className="h-3 w-3 rounded-full shadow-[0_0_8px_currentColor] transition-colors duration-300"
          style={{ backgroundColor: currentOption.color, color: currentOption.color }}
        />
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full z-50 mt-2 w-64 rounded-2xl border border-brand-border bg-brand-card/95 p-2 shadow-2xl backdrop-blur-xl animate-fadeIn">
          <div className="px-3 py-2 text-[11px] font-heading font-bold uppercase tracking-wider text-text-muted border-b border-brand-border/60">
            Select Visual Theme
          </div>

          <div className="mt-1 space-y-1">
            {options.map((opt) => {
              const isSelected = theme === opt.id;
              const OptIcon = opt.icon;
              return (
                <button
                  key={opt.id}
                  onClick={() => {
                    setTheme(opt.id);
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-xs transition-all duration-150 ${
                    isSelected
                      ? 'bg-brand-border/50 text-text-primary font-semibold shadow-sm'
                      : 'text-text-secondary hover:bg-brand-border/30 hover:text-text-primary'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3.5 w-3.5 rounded-full shrink-0 shadow-[0_0_6px_currentColor]"
                      style={{ backgroundColor: opt.color, color: opt.color }}
                    />
                    <div>
                      <div className="font-medium leading-none text-text-primary">{opt.name}</div>
                      <div className="mt-1 text-[10px] text-text-muted">{opt.description}</div>
                    </div>
                  </div>

                  {isSelected && <Check size={14} className="text-brand-red shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
