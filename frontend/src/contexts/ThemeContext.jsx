import React, { createContext, useContext, useState, useEffect } from 'react';

// Check for saved theme or system preference
const getSavedTheme = () => {
  try {
    const saved = localStorage.getItem('solon-theme');
    if (saved) return JSON.parse(saved);
  } catch (e) {}

  // Check system preference
  if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return { mode: 'dark', colors: {} };
  }

  return { mode: 'light', colors: {} };
};

const ThemeContext = createContext({
  theme: getSavedTheme(),
  setTheme: () => {},
  toggleTheme: () => {},
  exportTheme: () => {},
  importTheme: () => {},
});

export const ThemeProvider = ({ children }) => {
  const [theme, setTheme] = useState(getSavedTheme());

  // Apply theme to root
  useEffect(() => {
    const root = window.document.documentElement;

    if (theme.mode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    // Apply custom CSS variables
    if (theme.colors) {
      Object.entries(theme.colors).forEach(([key, value]) => {
        root.style.setProperty(`--${key}`, value);
      });
    }
  }, [theme]);

  // Save to localStorage on change
  useEffect(() => {
    try {
      localStorage.setItem('solon-theme', JSON.stringify(theme));
    } catch (e) {}
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => ({
      ...prev,
      mode: prev.mode === 'light' ? 'dark' : 'light'
    }));
  };

  const exportTheme = () => {
    const themeData = {
      name: `${new Date().toISOString().split('T')[0]} Theme`,
      mode: theme.mode,
      colors: theme.colors,
      created: new Date().toISOString()
    };
    // Create download link
    const blob = new Blob([JSON.stringify(themeData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `solon-theme-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importTheme = (file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const imported = JSON.parse(e.target.result);
        setTheme({
          name: imported.name,
          mode: imported.mode,
          colors: imported.colors,
          created: imported.created
        });
      } catch (err) {
        console.error('Invalid theme file');
      }
    };
    reader.readAsText(file);
  };

  return (
    <ThemeContext.Provider value={{
      theme,
      setTheme,
      toggleTheme,
      exportTheme,
      importTheme
    }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);