import { ArrowRight } from 'lucide-react';
import Reveal from './Reveal.jsx';

export default function CallToAction({ onJoin }) {
  return (
    <section id="join" className="relative overflow-hidden bg-ink text-bone">
      <div className="absolute inset-0" aria-hidden="true">
        <img
          src="https://images.unsplash.com/photo-1529699211952-734e80c4d42b?q=80&w=1800&auto=format&fit=crop"
          alt=""
          loading="lazy"
          className="ken-burns h-full w-full object-cover object-center opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-ink via-ink/55 to-ink" />
        <div className="absolute inset-0 [box-shadow:inset_0_0_220px_rgba(0,0,0,0.7)]" />
      </div>

      <div className="relative mx-auto max-w-4xl px-5 py-28 text-center sm:px-8 lg:py-40">
        <Reveal>
          <div className="flex items-center justify-center gap-4">
            <span className="h-px w-10 bg-gold" />
            <p className="eyebrow text-[10px] font-bold uppercase text-gold">04 — Begin</p>
            <span className="h-px w-10 bg-gold" />
          </div>
        </Reveal>

        <Reveal delay={120}>
          <h2 className="mt-8 font-display text-4xl font-black uppercase leading-[1.05] tracking-wide sm:text-6xl lg:text-7xl">
            Your next move
            <br />
            <span className="text-gold">starts here.</span>
          </h2>
        </Reveal>

        <Reveal delay={240}>
          <p className="mx-auto mt-7 max-w-xl font-serif text-xl italic leading-relaxed text-bone/75 sm:text-2xl">
            Enter the world of strategy. Challenge your friends. Become a
            chess master.
          </p>
        </Reveal>

        <Reveal delay={360}>
          <button
            onClick={onJoin}
            className="group mt-11 inline-flex items-center gap-3 bg-bone px-10 py-4 text-[12px] font-bold uppercase tracking-[0.32em] text-ink shadow-[0_20px_50px_rgba(0,0,0,0.5)] transition-all duration-500 hover:bg-gold"
          >
            Join ChessVerse
            <ArrowRight className="h-4 w-4 transition-transform duration-500 group-hover:translate-x-1.5" />
          </button>
          <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.3em] text-bone/45">
            Early access · Invitations sent in waves
          </p>
        </Reveal>
      </div>
    </section>
  );
}
