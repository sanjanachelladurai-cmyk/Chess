import { Globe, Users, Bot, ArrowUpRight } from 'lucide-react';
import Reveal from './Reveal.jsx';

const CARDS = [
  {
    id: '01',
    icon: Globe,
    title: 'Play Online',
    copy: 'Challenge players from around the world in real-time matches — find an opponent in seconds, at any hour.',
    image:
      'https://images.unsplash.com/photo-1528819622765-d6bcf132f793?q=80&w=1200&auto=format&fit=crop',
    alt: 'Two players deep in thought over a chess board',
  },
  {
    id: '02',
    icon: Users,
    title: 'Play With Friends',
    copy: 'Invite your friends and create private chess rooms — your board, your rules, your rivalry.',
    image:
      'https://images.unsplash.com/photo-1611195974226-a6a9be9dd763?q=80&w=1200&auto=format&fit=crop',
    alt: 'Chess pieces in dramatic studio light',
  },
  {
    id: '03',
    icon: Bot,
    title: 'Play With AI',
    copy: 'Sharpen your skills against intelligent opponents that adapt to your level — from first moves to grandmaster lines.',
    image:
      'https://images.unsplash.com/photo-1529699211952-734e80c4d42b?q=80&w=1200&auto=format&fit=crop',
    alt: 'A knight chess piece emerging from darkness',
  },
];

const MARQUEE = ['Play Online', 'Play With Friends', 'Play With AI', 'Tournaments', 'Global Leaderboard'];

export default function Features({ onJoin }) {
  return (
    <section id="features" className="relative bg-ink text-bone">
      <div className="mx-auto max-w-[1500px] px-5 py-24 sm:px-8 lg:px-12 lg:py-32">
        <div className="flex flex-wrap items-end justify-between gap-8">
          <Reveal>
            <div className="flex items-center gap-4">
              <span className="text-[11px] font-bold tracking-[0.3em] text-gold">02</span>
              <span className="h-px w-10 bg-bone/40" />
              <p className="eyebrow text-[10px] font-bold uppercase text-bone/60">Features</p>
            </div>
            <h2 className="mt-7 font-display text-4xl font-bold uppercase leading-[1.05] tracking-wide sm:text-5xl lg:text-6xl">
              Play your way
            </h2>
          </Reveal>
          <Reveal delay={150}>
            <p className="max-w-md text-base leading-relaxed text-bone/65">
              Three ways onto the board — and every one of them leads to a
              better game. Choose your opponent, choose your battlefield.
            </p>
          </Reveal>
        </div>

        <div className="mt-16 grid gap-6 md:grid-cols-3">
          {CARDS.map((card, i) => (
            <Reveal key={card.title} delay={i * 140}>
              <article className="card-sheen group relative flex h-full flex-col overflow-hidden border border-white/10 bg-coal transition-all duration-700 hover:-translate-y-2 hover:border-gold/50">
                <div className="relative overflow-hidden">
                  <img
                    src={card.image}
                    alt={card.alt}
                    loading="lazy"
                    className="aspect-[16/10] w-full object-cover grayscale-[35%] transition-all duration-[1200ms] ease-out group-hover:scale-110 group-hover:grayscale-0"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-coal via-transparent to-transparent" />
                  <span
                    aria-hidden="true"
                    className="text-outline absolute right-4 top-3 font-display text-5xl font-black"
                  >
                    {card.id}
                  </span>
                  <span className="absolute bottom-4 left-5 flex h-11 w-11 items-center justify-center border border-gold/60 bg-ink/60 text-gold backdrop-blur-sm transition-colors duration-500 group-hover:bg-gold group-hover:text-ink">
                    <card.icon className="h-5 w-5" strokeWidth={1.6} />
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-6 sm:p-7">
                  <h3 className="font-display text-xl font-bold uppercase tracking-[0.14em] sm:text-2xl">
                    {card.title}
                  </h3>
                  <p className="mt-3 flex-1 text-[15px] leading-relaxed text-bone/65">
                    {card.copy}
                  </p>
                  <button
                    onClick={onJoin}
                    className="group/btn mt-7 inline-flex w-fit items-center gap-2 text-[11px] font-bold uppercase tracking-[0.3em] text-gold transition-colors hover:text-bone"
                  >
                    Enter the arena
                    <ArrowUpRight className="h-4 w-4 transition-transform duration-500 group-hover/btn:-translate-y-0.5 group-hover/btn:translate-x-0.5" />
                  </button>
                  <span className="mt-3 block h-px w-full origin-left scale-x-0 bg-gradient-to-r from-gold to-transparent transition-transform duration-700 group-hover:scale-x-100" />
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </div>

      {/* Marquee divider */}
      <div className="overflow-hidden border-y border-white/10 py-5" aria-hidden="true">
        <div className="animate-marquee flex w-max items-center gap-10 whitespace-nowrap pr-10">
          {[...MARQUEE, ...MARQUEE, ...MARQUEE, ...MARQUEE].map((word, i) => (
            <span key={i} className="flex items-center gap-10">
              <span className="font-display text-lg font-semibold uppercase tracking-[0.35em] text-bone/45">
                {word}
              </span>
              <span className="text-sm text-gold">✦</span>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
