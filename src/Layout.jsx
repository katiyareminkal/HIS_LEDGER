import React, { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { auth } from './Firebase/firebase';
import { onAuthStateChanged } from 'firebase/auth';

import NavTop from './components/Navtop';
import SideNav from './components/Sidebar';
import ProductLandingPage from './components/pages/ProductLandingPage';
import { DEMO_BRAND, isDemoModeEnabled, isMedLedgerLocked } from './config/demoConfig';

function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const isHomePage = location.pathname === '/';
  const isPublicPage =
    location.pathname === '/Login' ||
    location.pathname === '/SignUp' ||
    location.pathname === '/product';
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user || null);
      setAuthReady(true);
      if (!user && !isPublicPage && !isHomePage) {
        navigate('/Login', { replace: true });
      }
    });
    return () => unsubscribe();
  }, [isPublicPage, isHomePage, navigate]);

  if (!authReady && !isPublicPage && !isHomePage) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-500/20 animate-pulse">
            <span className="text-white font-bold text-sm">CF</span>
          </div>
          <p className="text-sm font-medium text-slate-500">Loading workspace...</p>
        </div>
      </div>
    );
  }

  // Logged-out visitors on `/` see the public Product Landing Page instead of `/Login`
  if (isHomePage && !currentUser) {
    return (
      <div className="min-h-screen w-full bg-slate-50">
        <ProductLandingPage />
      </div>
    );
  }

  if (isPublicPage) {
    return (
      <div className="min-h-screen w-full bg-slate-50">
        <Outlet />
      </div>
    );
  }

  const showDemoBanner = isDemoModeEnabled();
  const medLedgerLocked = isMedLedgerLocked();

  return (
    <div className="h-screen w-full flex overflow-hidden bg-slate-50">
      {/* Persistent Brand Sidebar */}
      <SideNav />

      {/* Right Workspace Column */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        {showDemoBanner && (
          <div className="bg-slate-900 text-slate-200 px-4 py-1.5 text-[11px] flex items-center justify-between gap-3 border-b border-slate-800 flex-shrink-0">
            <div className="truncate font-medium">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-teal-400 mr-2 align-middle" />
              Demo Environment &bull; <strong className="text-white">{DEMO_BRAND.productName}</strong> by{' '}
              <a
                href={DEMO_BRAND.website}
                target="_blank"
                rel="noopener noreferrer"
                className="text-teal-400 hover:underline font-semibold"
              >
                {DEMO_BRAND.websiteLabel}
              </a>
              {medLedgerLocked && (
                <span className="ml-2 px-1.5 py-0.5 rounded bg-indigo-600 text-white text-[10px] font-bold">
                  MedLedger Locked
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => navigate('/product')}
              className="text-[11px] font-semibold text-teal-400 hover:text-teal-300 whitespace-nowrap flex-shrink-0"
            >
              Product &amp; Pricing &rarr;
            </button>
          </div>
        )}
        <NavTop />
        <main className="flex-1 overflow-y-auto px-5 py-6 md:px-8 md:py-7">
          <div className="mx-auto w-full max-w-[1600px]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

export default Layout;
