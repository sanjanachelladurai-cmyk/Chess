import { Crown } from 'lucide-react';

export default function Logo({ dark = false, compact = false, href = '#home' }) {
  return (
    <a href={href} className="group flex items-center gap-3" aria-label="ChessVerse — home">
      <span
        className={`flex h-10 w-10 items-center justify-center border transition-colors duration-500 ${
          dark
            ? 'border-ink/70 text-ink group-hover:bg-ink group-hover:text-bone'
            : 'border-bone/60 text-bone group-hover:bg-bone group-hover:text-ink'
        }`}
      >
        <Crown className="h-5 w-5" strokeWidth={1.5} />
      </span>
      {!compact && (
        <span className="leading-none">
          <span
            className={`block font-display text-lg font-bold tracking-[0.28em] ${
              dark ? 'text-ink' : 'text-bone'
            }`}
          >
            CHESS<span className="text-gold">VERSE</span>
          </span>
          <span
            className={`mt-1 block text-[8px] font-semibold uppercase tracking-[0.5em] ${
              dark ? 'text-ink/50' : 'text-bone/50'
            }`}
          >
            Art of Strategy
          </span>
        </span>
      )}
    </a>
  );
}
