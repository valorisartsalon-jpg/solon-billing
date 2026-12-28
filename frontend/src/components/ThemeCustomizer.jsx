import React, { useState } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import { Palette, Save, X } from 'lucide-react';

const ThemeCustomizer = () => {
  const { theme, setTheme, toggleTheme, exportTheme, importTheme } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const [customColors, setCustomColors] = useState({});
  const [themeName, setThemeName] = useState(theme.name || 'My Solon Theme');

  const colorInputs = {
    primary: theme.colors?.primary || '#6366f1',
    'bg-primary': theme.colors?.['bg-primary'] || '#ffffff',
    'bg-card': theme.colors?.['bg-card'] || '#f8fafc',
    'text-primary': theme.colors?.['text-primary'] || '#1e293b',
    'text-secondary': theme.colors?.['text-secondary'] || '#64748b',
    accent: theme.colors?.accent || '#10b981',
    success: theme.colors?.success || '#10b981',
    warning: theme.colors?.warning || '#f59e0b',
    error: theme.colors?.error || '#ef4444',
    'chart-1': theme.colors?.['chart-1'] || '#3b82f6',
    'chart-2': theme.colors?.['chart-2'] || '#8b5cf6',
    'chart-3': theme.colors?.['chart-3'] || '#ec4899',
  };

  const handleColorChange = (e) => {
    const { name, value } = e.target;
    setCustomColors(prev => ({
      ...prev,
      [name]: value
    }));

    // Apply immediately
    setTheme(prev => ({
      ...prev,
      colors: {
        ...prev.colors,
        [name]: value
      }
    }));
  };

  const saveTheme = () => {
    setTheme(prev => ({
      ...prev,
      name: themeName,
      colors: {
        ...customColors,
        primary: customColors.primary,
        'bg-primary': customColors['bg-primary'],
        'bg-card': customColors['bg-card'],
        'text-primary': customColors['text-primary'],
        'text-secondary': customColors['text-secondary'],
        accent: customColors.accent,
        success: customColors.success,
        warning: customColors.warning,
        error: customColors.error,
        'chart-1': customColors['chart-1'],
        'chart-2': customColors['chart-2'],
        'chart-3': customColors['chart-3'],
      }
    }));
    setIsOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm opacity-0 hidden"
         onClick={() => setIsOpen(false)}
         style={{ display: isOpen ? 'block' : 'none' }}>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-6"
           style={{ display: isOpen ? 'flex' : 'none' }}
           onClick={(e) => e.stopPropagation()}>
        <div className="bg-white dark:bg-gray-800 rounded-xl w-full max-w-md p-8 shadow-2xl transform transition-all duration-300"
             style={{ transform: isOpen ? 'scale(1)' : 'scale(0.9)' }}>
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold">Customize Theme</h2>
            <button
              onClick={() => setIsOpen(false)}
              className="text-gray-500 hover:text-gray-700"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="space-y-4">
            {/* Color Pickers */}
            {Object.entries(customColors).map(([key, defaultValue]) => (
              <div key={key}>
                <label className="text-sm text-foreground/60 mb-1 block">
                  {key.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                </label>
                <input
                  type="color"
                  name={key}
                  value={customColors[key] || defaultValue}
                  onChange={handleColorChange}
                  style={{
                    width: '100%',
                    height: '36px',
                    padding: '0 1rem',
                    border: '1px solid #ddd',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    appearance: 'none',
                    '&::-webkit-color-swatch-wrapper': { padding: '0' },
                    '&::-webkit-color-swatch': { borderRadius: '6px' },
                  }}
                />
              </div>
            ))}

            <div>
              <label className="text-sm text-foreground/60 mb-1 block">
                Theme Name
              </label>
              <input
                type="text"
                value={themeName}
                onChange={(e) => setThemeName(e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.75rem 1rem',
                  border: '1px solid #ddd',
                  borderRadius: '6px',
                  fontSize: '0.875rem'
                }}
              />
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={saveTheme}
                className="flex-1 rounded-md px-4 py-2 text-sm font-medium text-white bg-primary hover:bg-primary/90 transition-colors"
              >
                Save Theme
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="flex-1 rounded-md px-4 py-2 text-sm font-medium hover:bg-gray-100 transition-colors"
              >
                Cancel
              </button>
            </div>

            <div className="mt-6 pt-6 border-t text-xs text-foreground/60">
              <button
                onClick={exportTheme}
                className="hover:text-primary transition-colors mb-2"
              >
                Export Theme
              </button>
              <button
                onClick={() => {
                  // In a real app, this would show a file input
                  alert('Select a JSON theme file to import')
                }}
                className="hover:text-secondary transition-colors"
              >
                Import Theme
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ThemeCustomizer;