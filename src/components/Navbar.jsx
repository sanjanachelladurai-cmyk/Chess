import { useEffect, useState } from 'react';
import { Menu, X, ArrowUpRight } from 'lucide-react';
import Logo from './Logo.jsx';

const LINKS = [
  { label: 'Home', href: '#home' },
  { label: 'About', href: '#about' },
  { label: 'Features', href: '#features' },
  { label: 'Tournaments', href: '#tournaments' },
];

export default function Navbar({ onLogin, onGetStarted }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  const closeAnd = (fn) => () => {
    setOpen(false);
    fn?.();
  };

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 ${
          scrolled
            ? 'border-b border-white/10 bg-ink/85 backdrop-blur-xl'
            : 'border-b border-transparent bg-transparent'
        }`}
      >
        <nav
          className="mx-auto flex max-w-[1500px] items-center justify-between px-5 py-4 sm:px-8 lg:px-12"
          aria-label="Primary"
        >
          <Logo />

          <ul className="hidden items-center gap-10 lg:flex">
            {LINKS.map((link) => (
              <li key={link.label}>
                <a
                  href={link.href}
                  className="group relative text-[11px] font-semibold uppercase tracking-[0.3em] text-bone/80 transition-colors hover:text-bone"
                >
                  {link.label}
                  <span className="absolute -bottom-1.5 left-0 h-px w-0 bg-gold transition-all duration-500 group-hover:w-full" />
                </a>
              </li>
            ))}
          </ul>

          <div className="hidden items-center gap-3 lg:flex">
            <button
              onClick={onLogin}
              className="border border-bone/40 px-6 py-2.5 text-[11px] font-bold uppercase tracking-[0.28em] text-bone transition-all duration-500 hover:border-bone hover:bg-bone hover:text-ink"
            >
              Login
            </button>
            <button
              onClick={onGetStarted}
              className="group flex items-center gap-2 bg-bone px-6 py-2.5 text-[11px] font-bold uppercase tracking-[0.28em] text-ink transition-all duration-500 hover:bg-gold"
            >
              Get Started
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-500 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>
          </div>

          <button
            className="flex h-11 w-11 items-center justify-center border border-bone/40 text-bone lg:hidden"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
        </nav>
      </header>

      {/* Mobile menu */}
      <div
        className={`fixed inset-0 z-[60] flex flex-col bg-ink transition-all duration-500 lg:hidden ${
          open ? 'visible opacity-100' : 'invisible opacity-0'
        }`}
        aria-hidden={!open}
      >
        <div className="flex items-center justify-between px-5 py-4 sm:px-8">
          <Logo />
          <button
            className="flex h-11 w-11 items-center justify-center border border-bone/40 text-bone"
            onClick={() => setOpen(false)}
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <nav className="flex flex-1 flex-col justify-center px-8" aria-label="Mobile">
          <ul className="space-y-2">
            {LINKS.map((link, i) => (
              <li
                key={link.label}
                className={`transition-all duration-700 ${
                  open ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'
                }`}
                style={{ transitionDelay: `${i * 80}ms` }}
              >
                <a
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="group flex items-baseline gap-4 py-3"
                >
                  <span className="text-[10px] font-bold tracking-[0.3em] text-gold">
                    0{i + 1}
                  </span>
                  <span className="font-display text-4xl font-semibold uppercase tracking-wide text-bone transition-colors group-hover:text-gold">
                    {link.label}
                  </span>
                </a>
              </li>
            ))}
          </ul>
          <div
            className={`mt-10 flex gap-3 transition-all delay-300 duration-700 ${
              open ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'
            }`}
          >
            <button
              onClick={closeAnd(onLogin)}
              className="flex-1 border border-bone/40 py-4 text-[11px] font-bold uppercase tracking-[0.28em] text-bone"
            >
              Login
            </button>
            <button
              onClick={closeAnd(onGetStarted)}
              className="flex-1 bg-bone py-4 text-[11px] font-bold uppercase tracking-[0.28em] text-ink"
            >
              Get Started
            </button>
          </div>
          <p className="eyebrow mt-12 text-[9px] uppercase text-fog">ChessVerse — Art of Strategy</p>
        </nav>
      </div>
    </>
  );
}
