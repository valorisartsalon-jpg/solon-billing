import React from 'react';
import {
  BarChart3,
  CalendarDays,
  ClipboardCheck,
  LogOut,
  Moon,
  ReceiptIndianRupee,
  Package,
  Scissors,
  Sun,
  UserRoundCog,
  Users
} from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import { signOut } from '../supabaseClient';
import CustomSelect from './CustomSelect';
import valorisLogoFull from '../assets/Valoris-logo-1.png';
import { scrollToTop } from '../utils/salon';

const navItems = [
  { id: 'sales-summary', label: 'Dashboard', icon: BarChart3 },
  { id: 'sales-point', label: 'Sales Point', icon: ReceiptIndianRupee },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'services', label: 'Services', icon: Scissors },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'stylists', label: 'Stylists', icon: UserRoundCog },
  { id: 'attendance', label: 'Attendance', icon: ClipboardCheck },
  { id: 'appointments', label: 'Appointments', icon: CalendarDays }
];

const Header = ({ session, activePage, onNavigate }) => {
  const { theme, toggleTheme } = useTheme();
  const email = session?.user?.email || 'Account';

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (error) {
      console.error('Failed to sign out:', error);
    }
  };

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-50 hidden w-[260px] flex-col border-r border-border bg-card px-4 py-5 lg:flex">
        <button onClick={() => { onNavigate('sales-summary'); scrollToTop(); }} className="flex items-center gap-3 px-2 text-left">
          <img
            src={valorisLogoFull}
            alt="Valoris Art Salon"
            className="h-11 w-11 rounded-xl border border-border bg-card object-contain p-1"
          />
          <div>
            <p className="text-lg font-bold tracking-tight">Valoris</p>
            <p className="text-xs text-foreground/45">Business workspace</p>
          </div>
        </button>

        <nav className="mt-8 flex-1 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => { onNavigate(item.id); scrollToTop(); }}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${
                activePage === item.id
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-foreground/60 hover:bg-background hover:text-foreground'
              }`}
            >
              <item.icon className="h-5 w-5" />
              {item.label}
            </button>
          ))}
        </nav>

        <div className="border-t border-border pt-4">
          <div className="mb-3 rounded-2xl bg-background p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-foreground/45">Workspace</p>
            <p className="mt-2 truncate text-sm font-medium">{email}</p>
            <p className="mt-1 text-xs text-success">● Signed in</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={toggleTheme} className="flex items-center justify-center gap-2 rounded-xl border border-border px-3 py-2.5 text-xs font-medium hover:bg-background">
              {theme.mode === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              Theme
            </button>
            <button onClick={handleSignOut} className="flex items-center justify-center gap-2 rounded-xl border border-border px-3 py-2.5 text-xs font-medium hover:border-error/30 hover:bg-error/10 hover:text-error">
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-40 border-b border-border bg-card/90 px-4 py-3 backdrop-blur-xl lg:hidden">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <img
              src={valorisLogoFull}
              alt="Valoris Art Salon"
              className="h-9 w-9 rounded-lg border border-border bg-card object-contain p-1"
            />
            <span className="font-semibold">Valoris</span>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={toggleTheme} className="flex h-9 w-9 items-center justify-center rounded-xl border border-border">
              {theme.mode === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
            <button onClick={handleSignOut} className="flex h-9 w-9 items-center justify-center rounded-xl border border-border">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
        <CustomSelect
          value={activePage}
          onChange={(page) => { onNavigate(page); scrollToTop(); }}
          options={navItems.map((item) => ({ value: item.id, label: item.label }))}
          className="mt-3"
        />
      </header>

      <nav className="fixed bottom-2 left-2 right-2 z-50 grid grid-cols-4 rounded-2xl border border-border bg-card/95 p-1.5 shadow-2xl backdrop-blur-xl lg:hidden" style={{ paddingBottom: 'calc(0.375rem + env(safe-area-inset-bottom))' }}>
        {[
          navItems[0],
          navItems[1],
          navItems[2],
          navItems[6]
        ].map((item) => (
          <button
            type="button"
            key={item.id}
            onClick={() => { onNavigate(item.id); scrollToTop(); }}
            className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 text-[10px] font-medium ${
              activePage === item.id
                ? 'bg-primary text-white'
                : 'text-foreground/55'
            }`}
          >
            <item.icon className="h-5 w-5" />
            <span className="truncate">{item.id === 'sales-summary' ? 'Dashboard' : item.label}</span>
          </button>
        ))}
      </nav>
    </>
  );
};

export default Header;
