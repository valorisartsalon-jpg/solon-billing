import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';

const CustomSelect = ({
  value,
  onChange,
  options,
  placeholder = 'Select an option',
  className = '',
  disabled = false,
  ariaLabel
}) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef(null);
  const selected = options.find((option) => option.value === value);
  const filteredOptions = options.filter((option) =>
    option.label.toLowerCase().includes(search.toLowerCase())
  );

  useEffect(() => {
    const handleOutside = (event) => {
      if (!containerRef.current?.contains(event.target)) setOpen(false);
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const choose = (optionValue) => {
    onChange(optionValue);
    setOpen(false);
  };

  const toggleOpen = () => {
    setOpen((current) => {
      if (current) setSearch('');
      return !current;
    });
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel || placeholder}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={toggleOpen}
        className="premium-input flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left text-sm disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span className={selected ? 'text-foreground' : 'text-foreground/45'}>
          {selected?.label || placeholder}
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-foreground/45 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute inset-x-0 top-full z-50 mt-2 max-h-72 overflow-y-auto rounded-xl border border-border bg-card p-1.5 shadow-2xl"
        >
          <div className="sticky top-0 z-10 mb-1 flex items-center gap-2 rounded-lg border border-border bg-card px-3">
            <Search className="h-4 w-4 text-foreground/40" />
            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onClick={(event) => event.stopPropagation()}
              placeholder="Search options..."
              className="w-full bg-transparent py-2.5 text-sm outline-none"
              autoFocus
            />
          </div>
          {filteredOptions.map((option) => (
            <button
              type="button"
              role="option"
              aria-selected={option.value === value}
              key={option.value}
              onClick={() => choose(option.value)}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition ${
                option.value === value
                  ? 'bg-primary text-white'
                  : 'text-foreground hover:bg-background'
              }`}
            >
              <span>{option.label}</span>
              {option.value === value && <Check className="h-4 w-4" />}
            </button>
          ))}
          {filteredOptions.length === 0 && (
            <p className="px-3 py-6 text-center text-sm text-foreground/50">
              No matching options
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default CustomSelect;
