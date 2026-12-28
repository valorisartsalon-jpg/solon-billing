import React, { useEffect, useState } from 'react';
import { ThemeProvider } from './contexts/ThemeContext';
import './App.css';
import Header from './components/Header';
import AuthPage from './components/AuthPage';
import SalesPoint from './components/SalesPoint';
import SalesSummary from './components/SalesSummary';
import CustomerDetails from './components/CustomerDetails';
import ServiceDetails from './components/ServiceDetails';
import ProductDetails from './components/ProductDetails';
import StylishDetails from './components/StylishDetails';
import Attendance from './components/Attendance';
import AppointmentWindow from './components/AppointmentWindow';
import { supabase } from './supabaseClient';
import { scrollToTop } from './utils/salon';

function AppContent() {
  const [session, setSession] = useState(undefined);
  const [authError, setAuthError] = useState('');
  const [activePage, setActivePage] = useState('sales-summary');
  const [navigationContext, setNavigationContext] = useState(null);

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setAuthError(error.message);
        setSession(null);
        return;
      }
      setSession(data.session);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) setSession(nextSession);
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  if (session === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-foreground">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-primary/20 border-t-primary" />
          <p className="mt-4 text-sm text-foreground/60">Loading Valoris…</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <>
        {authError && <p role="alert" className="fixed left-4 top-4 z-50 rounded-lg bg-error px-4 py-2 text-sm text-white">{authError}</p>}
        <AuthPage onAuthenticated={setSession} />
      </>
    );
  }

  const renderPage = () => {
    const pageProps = { session, navigationContext };
    switch (activePage) {
      case 'sales-point':
        return <SalesPoint {...pageProps} />;
      case 'customers':
        return <CustomerDetails {...pageProps} />;
      case 'services':
        return <ServiceDetails {...pageProps} />;
      case 'products':
        return <ProductDetails {...pageProps} />;
      case 'stylists':
        return <StylishDetails {...pageProps} />;
      case 'attendance':
        return <Attendance {...pageProps} />;
      case 'appointments':
        return <AppointmentWindow {...pageProps} />;
      default:
        return <SalesSummary session={session} />;
    }
  };

  const handleNavigate = (page, context = null) => {
    setNavigationContext(context);
    setActivePage(page);
    scrollToTop();
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header session={session} activePage={activePage} onNavigate={(page) => handleNavigate(page)} />
      <main className="pb-20 lg:pb-0 lg:pl-[260px]">{renderPage()}</main>
    </div>
  );
}

function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}

export default App;