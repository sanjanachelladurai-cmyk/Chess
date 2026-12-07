import { ArrowRight, ArrowDown } from 'lucide-react';

export default function Hero({ onStartPlaying }) {
  return (
    <section id="home" className="relative flex min-h-svh flex-col overflow-hidden bg-ink">
      {/* Cinematic chess photograph (cropped from supplied reference) */}
      <div className="absolute inset-0" aria-hidden="true">
        <img
          src="/reference/chess.jpg"
          alt=""
          className="hero-img h-full w-full object-cover object-[80%_35%]"
        />
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              'linear-gradient(90deg, rgba(10,9,8,0.97) 0%, rgba(10,9,8,0.85) 34%, rgba(10,9,8,0.42) 62%, rgba(10,9,8,0.10) 100%)',
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-transparent to-ink/40" />
        <div className="absolute inset-0 [box-shadow:inset_0_0_180px_rgba(0,0,0,0.55)]" />
      </div>

      {/* Vertical side caption */}
      <div
        aria-hidden="true"
        className="hero-rise absolute right-7 top-1/2 z-10 hidden -translate-y-1/2 rotate-90 items-center gap-4 xl:flex"
        style={{ '--rise-delay': '1100ms' }}
      >
        <span className="h-px w-14 bg-bone/40" />
        <span className="eyebrow whitespace-nowrap text-[9px] uppercase text-bone/60">
          Play · Compete · Conquer
        </span>
      </div>

      {/* Main hero copy */}
      <div className="relative z-10 flex flex-1 items-center">
        <div className="mx-auto w-full max-w-[1500px] px-5 pb-16 pt-32 sm:px-8 lg:px-12">
          <div className="hero-rise flex items-center gap-4" style={{ '--rise-delay': '150ms' }}>
            <span className="h-px w-12 bg-gold" />
            <p className="eyebrow text-[10px] font-bold uppercase text-gold sm:text-[11px]">
              The premium chess arena
            </p>
          </div>

          <h1
            className="hero-rise mt-5 font-display font-black uppercase leading-[0.88] tracking-[0.06em] text-bone"
            style={{ '--rise-delay': '300ms', fontSize: 'clamp(4.5rem, 14vw, 12.5rem)' }}
          >
            Chess
          </h1>

          <div className="hero-rise mt-4 flex flex-wrap items-center gap-x-6 gap-y-3" style={{ '--rise-delay': '480ms' }}>
            <p className="font-display text-xl font-semibold uppercase tracking-[0.52em] text-bone sm:text-3xl lg:text-4xl">
              Art of Strategy
            </p>
            <span className="hidden h-px w-24 bg-gradient-to-r from-gold to-transparent sm:block" />
          </div>

          <p
            className="hero-rise mt-8 max-w-xl font-serif text-xl italic leading-relaxed text-bone/75 sm:text-2xl"
            style={{ '--rise-delay': '650ms' }}
          >
            “Chess is not just a game, it is a battle of ideas — outthink,
            outmanoeuvre, and outplay every opponent you face.”
          </p>

          <div className="hero-rise mt-6 hidden items-center gap-3 text-bone/50 lg:flex" style={{ '--rise-delay': '800ms' }}>
            <ArrowDown className="h-4 w-4 animate-bounce" />
            <span className="eyebrow text-[9px] uppercase">Scroll to explore</span>
          </div>
        </div>
      </div>

      {/* Bottom hero strip — definition + CTAs */}
      <div className="relative z-10 border-t border-white/12 bg-ink/45 backdrop-blur-md">
        <div className="mx-auto grid max-w-[1500px] items-center gap-6 px-5 py-7 sm:px-8 md:grid-cols-[auto_1fr_auto] md:gap-10 lg:px-12">
          <h2
            className="hero-rise font-display text-3xl font-bold uppercase tracking-[0.18em] text-bone sm:text-4xl"
            style={{ '--rise-delay': '900ms' }}
          >
            Strategy
          </h2>
          <p
            className="hero-rise max-w-xl font-serif text-lg italic leading-snug text-bone/70 md:text-xl"
            style={{ '--rise-delay': '1000ms' }}
          >
            “A plan or method for achieving a goal, especially by thinking
            ahead and deciding what to do.”
          </p>
          <div className="hero-rise flex flex-wrap gap-3" style={{ '--rise-delay': '1100ms' }}>
            <button
              onClick={onStartPlaying}
              className="group flex items-center gap-2 bg-bone px-7 py-3.5 text-[11px] font-bold uppercase tracking-[0.28em] text-ink transition-all duration-500 hover:bg-gold"
            >
              Start Playing
              <ArrowRight className="h-4 w-4 transition-transform duration-500 group-hover:translate-x-1" />
            </button>
            <a
              href="#about"
              className="flex items-center border border-bone/50 px-7 py-3.5 text-[11px] font-bold uppercase tracking-[0.28em] text-bone transition-all duration-500 hover:border-bone hover:bg-bone/10"
            >
              Explore Chess
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
