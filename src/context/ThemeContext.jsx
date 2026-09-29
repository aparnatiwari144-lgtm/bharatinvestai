import { createContext, useContext, useState, useEffect } from 'react';

const ThemeContext = createContext();

export const THEMES = {
  MIDNIGHT: 'midnight',
  CRIMSON: 'crimson',
  LIGHT: 'light',
};

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem('bharatinvest_theme');
      if (saved && (saved === 'midnight' || saved === 'crimson' || saved === 'light')) {
        return saved;
      }
    } catch (e) {}
    return 'midnight'; // Default theme: Midnight Blue + Neon
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('theme-midnight', 'theme-crimson', 'theme-light');
    root.classList.add(`theme-${theme}`);
    try {
      localStorage.setItem('bharatinvest_theme', theme);
    } catch (e) {}

    // Dispatch custom event for canvas backdrops
    window.dispatchEvent(new CustomEvent('themechange', { detail: { theme } }));
  }, [theme]);

  const cycleTheme = () => {
    setTheme((curr) => {
      if (curr === 'midnight') return 'crimson';
      if (curr === 'crimson') return 'light';
      return 'midnight';
    });
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme, cycleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
