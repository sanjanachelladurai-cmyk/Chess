export default function Loader({ leaving }) {
  const word = 'CHESSVERSE';
  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-ink transition-opacity duration-700 ${
        leaving ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <div className="flex overflow-hidden">
        {word.split('').map((letter, i) => (
          <span
            key={i}
            className="loader-letter font-display text-3xl font-semibold tracking-[0.35em] text-bone sm:text-4xl"
            style={{ '--letter-delay': `${i * 60}ms` }}
          >
            {letter}
          </span>
        ))}
      </div>
      <div className="mt-6 h-px w-56 overflow-hidden bg-white/10 sm:w-72">
        <div className="loader-line h-full w-full bg-gold" />
      </div>
      <p className="eyebrow mt-5 text-[10px] uppercase text-fog">Art of Strategy</p>
    </div>
  );
}
