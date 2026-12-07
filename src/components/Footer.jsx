import { useEffect, useState } from 'react';
import { Facebook, Instagram, Youtube, Twitter, X, Mail } from 'lucide-react';
import Logo from './Logo.jsx';

const SOCIALS = [
  { icon: Facebook, label: 'ChessVerse on Facebook', href: 'https://www.facebook.com' },
  { icon: Instagram, label: 'ChessVerse on Instagram', href: 'https://www.instagram.com' },
  { icon: Twitter, label: 'ChessVerse on X', href: 'https://www.x.com' },
  { icon: Youtube, label: 'ChessVerse on YouTube', href: 'https://www.youtube.com' },
];

const EXPLORE = [
  { label: 'Home', href: '#home' },
  { label: 'About', href: '#about' },
  { label: 'Features', href: '#features' },
  { label: 'Tournaments', href: '#tournaments' },
  { label: 'Join ChessVerse', href: '#join' },
];

export default function Footer({ onJoin }) {
  const [privacyOpen, setPrivacyOpen] = useState(false);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && setPrivacyOpen(false);
    if (privacyOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', onKey);
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [privacyOpen]);

  return (
    <footer className="border-t border-white/10 bg-ink text-bone">
      <div className="mx-auto max-w-[1500px] px-5 pb-10 pt-16 sm:px-8 lg:px-12 lg:pt-20">
        <div className="grid gap-12 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-6 max-w-sm font-serif text-lg italic leading-relaxed text-bone/60">
              The premium chess arena — connect, compete, and master the art
              of strategy, one move at a time.
            </p>
            <div className="mt-7 flex gap-3">
              {SOCIALS.map((social) => (
                <a
                  key={social.label}
                  href={social.href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={social.label}
                  className="flex h-10 w-10 items-center justify-center border border-white/20 text-bone/70 transition-all duration-500 hover:border-gold hover:bg-gold hover:text-ink"
                >
                  <social.icon className="h-4.5 w-4.5" strokeWidth={1.6} />
                </a>
              ))}
            </div>
          </div>

          <nav aria-label="Explore">
            <h3 className="eyebrow text-[10px] uppercase text-gold">Explore</h3>
            <ul className="mt-5 space-y-3">
              {EXPLORE.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="text-sm font-medium text-bone/65 transition-colors duration-300 hover:text-bone"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h3 className="eyebrow text-[10px] uppercase text-gold">Company</h3>
            <ul className="mt-5 space-y-3 text-sm font-medium">
              <li>
                <a
                  href="mailto:hello@chessverse.app"
                  className="inline-flex items-center gap-2 text-bone/65 transition-colors hover:text-bone"
                >
                  <Mail className="h-4 w-4 text-gold" />
                  hello@chessverse.app
                </a>
              </li>
              <li>
                <button
                  onClick={() => setPrivacyOpen(true)}
                  className="text-bone/65 transition-colors hover:text-bone"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  onClick={onJoin}
                  className="text-bone/65 transition-colors hover:text-bone"
                >
                  Request an invitation
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-7 text-[11px] font-semibold uppercase tracking-[0.25em] text-bone/40">
          <p>© 2026 ChessVerse. All rights reserved.</p>
          <p className="font-display tracking-[0.4em] text-bone/50">Art of Strategy</p>
        </div>
      </div>

      {/* Privacy policy dialog */}
      {privacyOpen && (
        <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label="Privacy Policy">
          <button
            aria-label="Close privacy policy"
            onClick={() => setPrivacyOpen(false)}
            className="fade-in absolute inset-0 bg-ink/80 backdrop-blur-sm"
          />
          <div className="modal-in relative max-h-[88svh] w-full max-w-lg overflow-y-auto border border-white/12 bg-coal px-7 py-9 sm:px-9">
            <button
              onClick={() => setPrivacyOpen(false)}
              aria-label="Close dialog"
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center border border-white/15 text-bone/70 transition-colors hover:border-gold hover:text-gold"
            >
              <X className="h-4 w-4" />
            </button>
            <p className="eyebrow text-[9px] uppercase text-gold">ChessVerse</p>
            <h2 className="mt-2 font-display text-2xl font-bold uppercase tracking-wide">
              Privacy Policy
            </h2>
            <div className="mt-5 space-y-4 text-sm leading-relaxed text-bone/70">
              <p>
                ChessVerse is currently in early access. This policy explains,
                in plain language, how we handle the little information you
                share with us while the platform is being built.
              </p>
              <p>
                <strong className="text-bone">What we collect.</strong> When
                you request an invitation, we store the player name and email
                address you provide — nothing more.
              </p>
              <p>
                <strong className="text-bone">How we use it.</strong> Solely
                to send your ChessVerse invitation and essential updates
                about the launch. We never sell your details, and we never
                send unrelated marketing.
              </p>
              <p>
                <strong className="text-bone">Your control.</strong> Email
                hello@chessverse.app at any time to see, correct, or erase
                your information. Erasure requests are honoured promptly.
              </p>
              <p>
                <strong className="text-bone">Cookies &amp; tracking.</strong>{' '}
                The early-access site uses no advertising trackers. A
                fuller policy will accompany the public launch.
              </p>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
}
