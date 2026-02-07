import React, { createContext, useContext, useState, useEffect } from 'react';

export type ThemeId = 'neon-noir' | 'aurora' | 'solar' | 'forest' | 'mono';

export interface ThemeOption {
  id: ThemeId;
  name: string;
  description: string;
  className: string;
  preview: string; // gradient for preview
}

export const themes: ThemeOption[] = [
  { id: 'neon-noir', name: 'Neon Noir', description: 'Black + Neon Green', className: '', preview: 'linear-gradient(135deg, #0a0f1a, #00d68f)' },
  { id: 'aurora', name: 'Aurora', description: 'Purple / Blue / Pink', className: 'theme-aurora', preview: 'linear-gradient(135deg, #1a0a2e, #8b5cf6, #ec4899)' },
  { id: 'solar', name: 'Solar', description: 'Orange / Yellow', className: 'theme-solar', preview: 'linear-gradient(135deg, #1a0f0a, #f59e0b, #f2c94c)' },
  { id: 'forest', name: 'Forest', description: 'Green / Earth', className: 'theme-forest', preview: 'linear-gradient(135deg, #0a1a0f, #22c55e, #a8e063)' },
  { id: 'mono', name: 'Mono Pro', description: 'Minimal Grayscale', className: 'theme-mono', preview: 'linear-gradient(135deg, #0a0a0a, #d4d4d4)' },
];

interface ThemeContextType {
  currentTheme: ThemeId;
  setTheme: (theme: ThemeId) => void;
  themeConfig: ThemeOption;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentTheme, setCurrentTheme] = useState<ThemeId>(() => {
    const saved = localStorage.getItem('auralis-theme');
    return (saved as ThemeId) || 'neon-noir';
  });

  const themeConfig = themes.find(t => t.id === currentTheme) || themes[0];

  useEffect(() => {
    localStorage.setItem('auralis-theme', currentTheme);
    const root = document.documentElement;
    // Remove all theme classes
    themes.forEach(t => {
      if (t.className) root.classList.remove(t.className);
    });
    // Add current theme class
    if (themeConfig.className) {
      root.classList.add(themeConfig.className);
    }
  }, [currentTheme, themeConfig]);

  const setTheme = (theme: ThemeId) => setCurrentTheme(theme);

  return (
    <ThemeContext.Provider value={{ currentTheme, setTheme, themeConfig }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within a ThemeProvider');
  return context;
};
