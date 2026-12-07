import {
  Zap,
  MessagesSquare,
  Lock,
  Trophy,
  Crown,
  TrendingUp,
  TrendingDown,
  Minus,
  ArrowRight,
  CalendarDays,
} from 'lucide-react';
import Reveal from './Reveal.jsx';

const FEATURES = [
  {
    icon: Zap,
    title: 'Real-time matches',
    copy: 'Moves land the instant they are played. No waiting, no refreshing — just chess, live.',
  },
  {
    icon: MessagesSquare,
    title: 'Live chat during gameplay',
    copy: 'Talk tactics, trade friendly jibes, or simply say “good game” — conversation flows with the game.',
  },
  {
    icon: Lock,
    title: 'Friends & private rooms',
    copy: 'Create a room, share the link, and the board is yours alone until you say otherwise.',
  },
  {
    icon: Trophy,
    title: 'Online tournaments',
    copy: 'Scheduled arenas for every time control, from lightning blitz to slow classical battles.',
  },
  {
    icon: Crown,
    title: 'Global leaderboard',
    copy: 'Climb the rankings and see how your rating stacks up against players across the world.',
  },
];

const LEADERS = [
  { rank: 1, name: 'GrandStrategy', rating: 2841, trend: 'up' },
  { rank: 2, name: 'KnightOwl', rating: 2798, trend: 'same' },
  { rank: 3, name: 'QueenGambit88', rating: 2765, trend: 'up' },
  { rank: 4, name: 'SilentPawn', rating: 2712, trend: 'down' },
  { rank: 5, name: 'EndgameAce', rating: 2690, trend: 'up' },
];

const TOURNAMENTS = [
  { name: 'Weekly Arena', format: 'Blitz · 5+3', cadence: 'Every week', field: 'Open to all levels' },
  { name: 'Weekend Classic', format: 'Classical · 30+20', cadence: 'Every weekend', field: 'Rated sections' },
  { name: 'Blitz Championship', format: 'Blitz · 3+2', cadence: 'Monthly final', field: 'Top rated players' },
];

function TrendIcon({ trend }) {
  if (trend === 'up') return <TrendingUp className="h-4 w-4 text-gold" />;
  if (trend === 'down') return <TrendingDown className="h-4 w-4 text-red-300/80" />;
  return <Minus className="h-4 w-4 text-fog" />;
}

export default function Connect({ onJoin }) {
  return (
    <section id="tournaments" className="relative bg-bone text-ink">
      <div className="mx-auto max-w-[1500px] px-5 py-24 sm:px-8 lg:px-12 lg:py-32">
        <div className="grid gap-16 lg:grid-cols-[1fr_1.15fr] lg:gap-20">
          {/* Left — sticky intro + leaderboard preview */}
          <div className="lg:sticky lg:top-28 lg:self-start">
            <Reveal>
              <div className="flex items-center gap-4">
                <span className="text-[11px] font-bold tracking-[0.3em] text-gold">03</span>
                <span className="h-px w-10 bg-ink/40" />
                <p className="eyebrow text-[10px] font-bold uppercase text-ink/60">
                  Connect &amp; Compete
                </p>
              </div>
              <h2 className="mt-7 font-display text-4xl font-bold uppercase leading-[1.08] tracking-wide sm:text-5xl">
                One board.
                <br />
                The whole world.
              </h2>
              <p className="mt-6 max-w-md text-base leading-relaxed text-ink/70">
                Every move connects you — to friends across the street or
                rivals across the ocean. Chat, compete, climb, repeat.
              </p>
            </Reveal>

            <Reveal delay={180}>
              <div className="mt-10 border border-ink/15 bg-ink text-bone shadow-xl">
                <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
                  <p className="eyebrow text-[9px] uppercase text-gold">Global Leaderboard</p>
                  <span className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.25em] text-bone/50">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-gold" />
                    Live preview
                  </span>
                </div>
                <ul>
                  {LEADERS.map((player) => (
                    <li
                      key={player.rank}
                      className="flex items-center gap-4 border-b border-white/5 px-6 py-3.5 transition-colors duration-300 last:border-b-0 hover:bg-white/5"
                    >
                      <span className="w-6 font-display text-lg font-bold text-gold">
                        {String(player.rank).padStart(2, '0')}
                      </span>
                      <span className="flex-1 truncate text-sm font-semibold tracking-wide">
                        {player.name}
                      </span>
                      <TrendIcon trend={player.trend} />
                      <span className="w-14 text-right font-display text-base font-bold">
                        {player.rating}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          </div>

          {/* Right — feature rows */}
          <div id="connect">
            {FEATURES.map((feature, i) => (
              <Reveal key={feature.title} delay={i * 90}>
                <div className="group flex gap-5 border-b border-ink/12 py-8 transition-all duration-500 first:pt-2 hover:bg-ink/[0.03] sm:gap-7 sm:px-4">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center border border-ink/40 transition-all duration-500 group-hover:border-gold group-hover:bg-ink group-hover:text-gold">
                    <feature.icon className="h-6 w-6" strokeWidth={1.5} />
                  </span>
                  <div>
                    <h3 className="font-display text-xl font-bold uppercase tracking-[0.12em] sm:text-2xl">
                      {feature.title}
                    </h3>
                    <p className="mt-2 max-w-lg text-[15px] leading-relaxed text-ink/65">
                      {feature.copy}
                    </p>
                  </div>
                  <span className="ml-auto hidden self-start pt-2 text-[11px] font-bold tracking-[0.3em] text-ink/30 transition-colors group-hover:text-gold sm:block">
                    0{i + 1}
                  </span>
                </div>
              </Reveal>
            ))}
          </div>
        </div>

        {/* Tournaments */}
        <Reveal delay={120}>
          <div className="mt-24 flex flex-wrap items-end justify-between gap-6">
            <h3 className="font-display text-3xl font-bold uppercase tracking-wide sm:text-4xl">
              Upcoming tournaments
            </h3>
            <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.28em] text-ink/50">
              <CalendarDays className="h-4 w-4 text-gold" />
              Seats open with early access
            </p>
          </div>
        </Reveal>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {TOURNAMENTS.map((t, i) => (
            <Reveal key={t.name} delay={i * 120}>
              <article className="group relative overflow-hidden bg-ink p-7 text-bone transition-transform duration-700 hover:-translate-y-1.5">
                <span
                  aria-hidden="true"
                  className="absolute -right-3 -top-7 font-display text-[6.5rem] font-black leading-none text-white/[0.06] transition-colors duration-700 group-hover:text-gold/15"
                >
                  {i + 1}
                </span>
                <Trophy className="relative h-7 w-7 text-gold" strokeWidth={1.5} />
                <h4 className="relative mt-5 font-display text-2xl font-bold uppercase tracking-wide">
                  {t.name}
                </h4>
                <dl className="relative mt-5 space-y-2.5 text-sm text-bone/65">
                  <div className="flex justify-between border-b border-white/10 pb-2.5">
                    <dt className="uppercase tracking-[0.2em] text-bone/45">Format</dt>
                    <dd className="font-semibold text-bone">{t.format}</dd>
                  </div>
                  <div className="flex justify-between border-b border-white/10 pb-2.5">
                    <dt className="uppercase tracking-[0.2em] text-bone/45">Schedule</dt>
                    <dd className="font-semibold text-bone">{t.cadence}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="uppercase tracking-[0.2em] text-bone/45">Field</dt>
                    <dd className="font-semibold text-bone">{t.field}</dd>
                  </div>
                </dl>
                <button
                  onClick={onJoin}
                  className="relative mt-7 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.3em] text-gold transition-colors hover:text-bone"
                >
                  Reserve your seat
                  <ArrowRight className="h-4 w-4 transition-transform duration-500 group-hover:translate-x-1" />
                </button>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
