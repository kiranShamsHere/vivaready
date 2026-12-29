import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import Logo from './Logo';

interface NavEntry {
  label: string;
  to: string;
  hash?: string;
}

const NAV_ITEMS: NavEntry[] = [
  { label: 'Home', to: '/home' },
  { label: 'How it works', to: '/home', hash: 'how-it-works' },
  { label: 'Practice', to: '/practice' },
  { label: 'Tips', to: '/home', hash: 'tips' },
  { label: 'FAQ', to: '/home', hash: 'faq' },
];

export default function Navbar() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const hamburgerRef = useRef<HTMLButtonElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!drawerOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeBtnRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDrawerOpen(false);
        hamburgerRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [drawerOpen]);

  const closeDrawer = () => setDrawerOpen(false);

  const handleNavClick = (item: NavEntry) => {
    closeDrawer();
    if (!item.hash) {
      navigate(item.to);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (location.pathname === '/home') {
      const target = document.getElementById(item.hash);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        window.history.replaceState(null, '', `/home#${item.hash}`);
        return;
      }
    }

    navigate(`/home#${item.hash}`);
  };

  const isActive = (item: NavEntry) => {
    if (item.hash) {
      return location.pathname === '/home' && location.hash === `#${item.hash}`;
    }
    if (item.to === '/home') {
      return location.pathname === '/home' && !location.hash;
    }
    return location.pathname === item.to;
  };

  return (
    <>
      <header className="vr-header">
        <div className="vr-container vr-header-inner">
          <div className="vr-header-left">
            <button
              ref={hamburgerRef}
              type="button"
              className="vr-hamburger"
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              aria-controls="mobile-nav-drawer"
              onClick={() => setDrawerOpen(true)}
            >
              <Menu size={22} aria-hidden="true" />
            </button>

            <Link
              to="/home"
              className="inline-flex items-center min-h-[44px] no-underline"
              aria-label="VivaReady home"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            >
              <Logo tone="dark" />
            </Link>
          </div>

          <nav className="vr-nav-desktop" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.label}
                href={item.hash ? `${item.to}#${item.hash}` : item.to}
                className={`vr-nav-link ${isActive(item) ? 'active' : ''}`}
                onClick={(e) => {
                  e.preventDefault();
                  handleNavClick(item);
                }}
              >
                {item.label}
              </a>
            ))}
          </nav>

          <Link to="/practice" className="vr-btn vr-btn-primary vr-btn-sm">
            Start viva
          </Link>
        </div>
      </header>

      {/* Dark overlay */}
      <div
        className={`vr-drawer-overlay ${drawerOpen ? 'open' : ''}`}
        onClick={closeDrawer}
        aria-hidden={!drawerOpen}
      />

      {/* Slide-in LEFT drawer */}
      <aside
        id="mobile-nav-drawer"
        className={`vr-drawer ${drawerOpen ? 'open' : ''}`}
        aria-label="Mobile navigation"
        aria-hidden={!drawerOpen}
        inert={!drawerOpen ? true : undefined}
      >
        <div>
          <div className="vr-drawer-header">
            <Logo tone="light" />
            <button
              ref={closeBtnRef}
              type="button"
              className="vr-drawer-close"
              aria-label="Close navigation menu"
              onClick={() => {
                closeDrawer();
                hamburgerRef.current?.focus();
              }}
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>

          <nav className="vr-drawer-nav">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.label}
                href={item.hash ? `${item.to}#${item.hash}` : item.to}
                className={`vr-drawer-link ${isActive(item) ? 'active' : ''}`}
                onClick={(e) => {
                  e.preventDefault();
                  handleNavClick(item);
                }}
              >
                {item.label}
              </a>
            ))}
          </nav>
        </div>

        <div className="pt-4 border-t border-white/15">
          <Link
            to="/practice"
            className="vr-btn vr-btn-amber w-full"
            onClick={closeDrawer}
          >
            Start viva
          </Link>
        </div>
      </aside>
    </>
  );
}
