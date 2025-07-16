import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';

import NavTop from './Components/Navtop';
import SideNav from './Components/Sidebar';

function Layout() {
  const location = useLocation();
  const isAuthPage = location.pathname === '/Login' || location.pathname === '/SignUp';

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
  {/* Top Navbar */}
  {!isAuthPage && (
    <div style={{ height: '44px', flexShrink: 0 }}>
      <NavTop />
    </div>
  )}

  {/* Main Body: SideNav + Main Content */}
  <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
    {/* Sidebar */}
    {!isAuthPage && (
      <div
  style={{
    width: '240px',
    overflowY: 'scroll', // scrolling enabled
    flexShrink: 0,
    scrollbarWidth: 'none', // Firefox
    msOverflowStyle: 'none', // Internet Explorer/Edge
    marginTop:"2%",
  }}
  className="no-scrollbar"
>
  <SideNav />
</div>
    )}

    {/* Main Content */}
    <div
      style={{
        flex: 1,
        padding: isAuthPage ? '0' : '24px',
        overflowY: 'auto',
      }}
    >
      <Outlet />
    </div>
  </div>
</div>



  );
}

export default Layout;
