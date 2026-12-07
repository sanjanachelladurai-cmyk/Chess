import { Bot, Puzzle, Globe, History as HistoryIcon, ArrowRight } from 'lucide-react';

const TYPE_META = {
  ai: { icon: Bot, label: 'AI match' },
  puzzle: { icon: Puzzle, label: 'Puzzle' },
  online: { icon: Globe, label: 'Online match' },
};

const RESULT_META = {
  win: { label: 'Win', cls: 'border-gold/50 bg-gold/10 text-gold' },
  loss: { label: 'Loss', cls: 'border-red-300/40 bg-red-400/10 text-red-200' },
  draw: { label: 'Draw', cls: 'border-white/20 bg-white/5 text-bone/70' },
  solved: { label: 'Solved', cls: 'border-gold/50 bg-gold/10 text-gold' },
};

export default function HistoryList({ entries, isGuest, onUpgrade, onPlay }) {
  if (!entries.length) {
    return (
      <div className="border border-white/10 bg-coal px-6 py-16 text-center">
        <HistoryIcon className="mx-auto h-8 w-8 text-fog/50" />
        <h3 className="mt-5 font-display text-xl font-bold uppercase tracking-wide text-bone">
          No moves on record
        </h3>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-bone/55">
          {isGuest
            ? 'Your guest history lives here until the session expires. Play a match or solve a puzzle to begin.'
            : 'Your account history will build with every match you play.'}
        </p>
        <button
          onClick={onPlay}
          className="mt-6 inline-flex items-center gap-2 bg-bone px-6 py-3 text-[10px] font-bold uppercase tracking-[0.24em] text-ink transition-colors hover:bg-gold"
        >
          Play your first match
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="border border-white/10 bg-coal">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
        <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-fog">
          {isGuest ? 'This guest session' : 'Your account history'}
        </p>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-bone/45">
          {entries.length} {entries.length === 1 ? 'record' : 'records'}
        </p>
      </div>
      <ul>
        {entries.map((entry) => {
          const meta = TYPE_META[entry.type] || TYPE_META.ai;
          const result = RESULT_META[entry.result] || RESULT_META.draw;
          const Icon = meta.icon;
          return (
            <li
              key={entry.id}
              className="flex flex-wrap items-center gap-4 border-b border-white/5 px-5 py-4 last:border-b-0 hover:bg-white/[0.03]"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center border border-white/15 text-gold">
                <Icon className="h-4 w-4" strokeWidth={1.6} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-bone">{entry.title}</p>
                <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-fog">
                  {meta.label} · {entry.opponent} · {entry.moves} move{entry.moves === 1 ? '' : 's'}
                </p>
              </div>
              <span className="hidden text-[10px] font-bold uppercase tracking-[0.18em] text-bone/40 sm:block">
                {new Date(entry.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
              <span className={`border px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.2em] ${result.cls}`}>
                {result.label}
              </span>
            </li>
          );
        })}
      </ul>
      {isGuest && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-gold/[0.05] px-5 py-4">
          <p className="text-xs leading-relaxed text-bone/60">
            This history disappears when your guest session ends.
          </p>
          <button
            onClick={onUpgrade}
            className="text-[10px] font-bold uppercase tracking-[0.22em] text-gold transition-colors hover:text-bone"
          >
            Create an account to keep it
          </button>
        </div>
      )}
    </div>
  );
}
