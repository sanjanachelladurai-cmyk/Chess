import { Check } from 'lucide-react';
import Reveal from './Reveal.jsx';

const POINTS = [
  'Connect with players from every corner of the world',
  'Compete in real-time matches, at your pace',
  'Improve your strategic thinking with every single move',
];

export default function About() {
  return (
    <section id="about" className="relative overflow-hidden bg-paper text-ink">
      {/* Decorative watermark */}
      <span
        aria-hidden="true"
        className="text-outline-dark pointer-events-none absolute -right-6 top-8 select-none font-display text-[11rem] font-black leading-none opacity-40 lg:text-[16rem]"
      >
        64
      </span>

      <div className="relative mx-auto grid max-w-[1500px] items-center gap-14 px-5 py-24 sm:px-8 lg:grid-cols-2 lg:gap-20 lg:px-12 lg:py-32">
        <div>
          <Reveal>
            <div className="flex items-center gap-4">
              <span className="text-[11px] font-bold tracking-[0.3em] text-gold">01</span>
              <span className="h-px w-10 bg-ink/40" />
              <p className="eyebrow text-[10px] font-bold uppercase text-ink/60">
                About ChessVerse
              </p>
            </div>
          </Reveal>

          <Reveal delay={100}>
            <h2 className="mt-7 font-display text-4xl font-bold uppercase leading-[1.08] tracking-wide sm:text-5xl lg:text-[3.4rem]">
              Where minds meet over sixty-four squares
            </h2>
          </Reveal>

          <Reveal delay={200}>
            <p className="mt-7 max-w-xl text-base leading-relaxed text-ink/70 sm:text-lg">
              ChessVerse is a premium online chess platform where players
              connect, compete, and sharpen the strategic thinking that
              defines great chess — whether it is your first opening or your
              thousandth endgame.
            </p>
            <p className="mt-5 max-w-xl font-serif text-xl italic leading-relaxed text-ink/70">
              Step onto the board, meet your opponent, and discover how deep
              a single move can go.
            </p>
          </Reveal>

          <Reveal delay={300}>
            <ul className="mt-9 space-y-4">
              {POINTS.map((point) => (
                <li key={point} className="group flex items-start gap-4">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center border border-ink/50 transition-colors duration-500 group-hover:bg-ink group-hover:text-bone">
                    <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                  </span>
                  <span className="text-[15px] font-medium leading-relaxed text-ink/80">
                    {point}
                  </span>
                </li>
              ))}
            </ul>
          </Reveal>

          <Reveal delay={400}>
            <div className="mt-11 flex flex-wrap items-center gap-x-10 gap-y-4 border-t border-ink/15 pt-8">
              {[
                ['64', 'Squares, infinite ideas'],
                ['24/7', 'Boards always open'],
                ['∞', 'Moves to master'],
              ].map(([value, label]) => (
                <div key={label}>
                  <p className="font-display text-3xl font-bold">{value}</p>
                  <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.28em] text-ink/50">
                    {label}
                  </p>
                </div>
              ))}
            </div>
          </Reveal>
        </div>

        <Reveal delay={200} className="relative">
          <div className="group relative">
            <div
              aria-hidden="true"
              className="absolute -right-4 -top-4 h-full w-full border border-ink/25 transition-transform duration-700 group-hover:-translate-x-1 group-hover:-translate-y-1"
            />
            <div className="relative overflow-hidden">
              <img
                src="https://images.unsplash.com/photo-1586165368502-1bad197a6461?q=80&w=1400&auto=format&fit=crop"
                alt="Chess pieces arranged on a board under dramatic light"
                className="aspect-[4/5] w-full object-cover transition-transform duration-[1400ms] ease-out group-hover:scale-105 sm:aspect-[5/5]"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-ink/35 via-transparent to-transparent" />
            </div>
            <figure className="absolute -bottom-8 left-5 max-w-[280px] bg-ink px-6 py-5 text-bone shadow-2xl sm:-left-8 sm:px-7">
              <blockquote className="font-serif text-lg italic leading-snug">
                “Every master was once a beginner who refused to give up.”
              </blockquote>
              <figcaption className="eyebrow mt-3 text-[8px] uppercase text-gold">
                The ChessVerse way
              </figcaption>
            </figure>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
