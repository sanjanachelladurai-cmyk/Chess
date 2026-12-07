import { Crown } from 'lucide-react';
import { initialsFor } from '../../services/sessionService.js';

const SIZES = {
  sm: 'h-10 w-10 text-sm',
  md: 'h-14 w-14 text-lg',
  lg: 'h-20 w-20 text-2xl',
};

export default function GuestAvatar({ name, seed = '0', size = 'md', isGuest = true }) {
  // Deterministic warm shade from the avatar seed — stays inside the theme.
  const tint = parseInt(String(seed).slice(-2) || '20', 16) % 24;
  const background = `linear-gradient(145deg, hsl(${38 + tint}, 42%, 62%) 0%, hsl(${30 + tint}, 28%, 28%) 100%)`;

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center border border-gold/60 font-display font-bold uppercase tracking-wider text-ink shadow-[inset_0_1px_0_rgba(255,255,255,.35)] ${SIZES[size]}`}
      style={{ background }}
      aria-hidden="true"
    >
      {initialsFor(name)}
      {isGuest && (
        <span className="absolute -bottom-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-ink bg-gold text-ink">
          <Crown className="h-2.5 w-2.5" strokeWidth={2.5} />
        </span>
      )}
    </span>
  );
}
