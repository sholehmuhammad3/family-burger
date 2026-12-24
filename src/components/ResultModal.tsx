import { Star, Play, RotateCcw, Home, Flame, Sparkles } from 'lucide-react';
import { CUSTOMERS, type HudSnapshot } from '../game/types';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export function PauseModal({ onResume, onRestart, onTitle }: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#2D1A12]/45 p-5">
      <div className="animate-modal-enter w-full max-w-xs rounded-3xl border-[3px] border-[#3C1F14] bg-[#FFF7EA] p-6 text-center shadow-[0_10px_0_#3C1F14]">
        <h2 className="font-display text-3xl font-bold text-[#3C1F14]">Jeda</h2>
        <div className="mt-5 flex flex-col gap-3">
          <button
            type="button"
            onClick={onResume}
            className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-[#3C1F14] bg-[#34A853] px-5 py-2.5 font-display text-lg font-bold text-white shadow-[0_4px_0_#3C1F14] transition-transform active:translate-y-0.5 active:shadow-[0_1px_0_#3C1F14]"
          >
            <Play className="h-5 w-5 fill-current" />
            Lanjut
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-[#3C1F14] bg-[#FFD447] px-5 py-2.5 font-display text-lg font-bold text-[#3C1F14] shadow-[0_4px_0_#3C1F14] transition-transform active:translate-y-0.5 active:shadow-[0_1px_0_#3C1F14]"
          >
            <RotateCcw className="h-5 w-5" />
            Ulangi
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-[#3C1F14] bg-[#F2E3C9] px-5 py-2.5 font-display text-lg font-bold text-[#3C1F14] shadow-[0_4px_0_#3C1F14] transition-transform active:translate-y-0.5 active:shadow-[0_1px_0_#3C1F14]"
          >
            <Home className="h-5 w-5" />
            Menu Awal
          </button>
        </div>
      </div>
    </div>
  );
}

interface ResultModalProps {
  snap: HudSnapshot;
  onNext: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export function ResultModal({ snap, onNext, onRestart, onTitle }: ResultModalProps) {
  const result = snap.result;
  if (!result) return null;
  const customer = CUSTOMERS[snap.customer];

  const isGross = result.verdict === 'gross';
  const isSpicy = result.verdict === 'spicy';
  const isTiny = result.verdict === 'tiny';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#2D1A12]/48 p-4">
      <div className="animate-modal-enter w-full max-w-sm rounded-3xl border-[3px] border-[#3C1F14] bg-[#FFF7EA] p-6 text-center shadow-[0_10px_0_#3C1F14]">
        {/* Customer Portrait with Reaction Tint & Accent */}
        <div className="relative mx-auto -mt-16 mb-2 h-28 w-28">
          <div
            className={`relative h-full w-full overflow-hidden rounded-full border-4 border-[#3C1F14] bg-white shadow-[0_6px_0_#3C1F14] ${
              isGross
                ? 'ring-4 ring-[#7c8f3d]'
                : isSpicy
                  ? 'ring-4 ring-[#EF4444]'
                  : isTiny
                    ? 'ring-4 ring-[#60A5FA]'
                    : 'ring-4 ring-[#FFD447]'
            }`}
          >
            <img
              src={customer.imageUrl}
              alt={customer.name}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover object-top"
            />
            {(isGross || isSpicy || isTiny) && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  backgroundColor: isGross
                    ? 'rgba(124, 143, 61, 0.42)'
                    : isSpicy
                      ? 'rgba(230, 56, 38, 0.34)'
                      : 'rgba(147, 197, 253, 0.24)',
                  mixBlendMode: 'multiply',
                }}
              />
            )}
          </div>

          {/* Crisp reaction icon corner badge */}
          <div
            className={`absolute -right-1 -bottom-1 flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#3C1F14] text-white shadow-[0_2px_0_#3C1F14] ${
              isGross
                ? 'bg-[#6F8230]'
                : isSpicy
                  ? 'bg-[#EF4444]'
                  : isTiny
                    ? 'bg-[#3B82F6]'
                    : 'bg-[#F59E0B]'
            }`}
            aria-hidden="true"
          >
            {isGross ? (
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M7 9l3 2m-3 0l3-2M14 9l3 2m-3 0l3-2" strokeLinecap="round" />
                <path d="M7.5 16c1.5-2 3 2 4.5 0s3 2 4.5 0" strokeLinecap="round" />
              </svg>
            ) : isSpicy ? (
              <Flame className="h-5 w-5 fill-current" />
            ) : isTiny ? (
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
                <path d="M12 3.5c-2.8 4-5.5 7.4-5.5 10.5a5.5 5.5 0 0 0 11 0c0-3.1-2.7-6.5-5.5-10.5z" />
              </svg>
            ) : (
              <Sparkles className="h-5 w-5" />
            )}
          </div>
        </div>

        {/* 1-3 Stars */}
        <div className="flex items-center justify-center gap-1.5" aria-label={`${result.stars} dari 3 bintang`}>
          {[1, 2, 3].map((s) => (
            <Star
              key={s}
              className={`h-8 w-8 stroke-[#3C1F14] stroke-[2.2] ${
                s <= result.stars ? 'fill-[#FFD447]' : 'fill-[#E6D5BC]'
              }`}
            />
          ))}
        </div>

        <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#3C1F14]">
          {isGross
            ? 'Aduh, Kotor!'
            : isSpicy
              ? 'Super Pedas!'
              : result.verdict === 'delicious'
                ? 'Burger Juara!'
                : result.verdict === 'good'
                  ? 'Mantap!'
                  : 'Kurang Tinggi!'}
        </h2>
        <p className="mt-1 text-sm font-medium text-[#5C3D2E]">{result.reactionLine}</p>

        {/* Stats strip (tabular numerals, clean typographic hierarchy) */}
        <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl border-2 border-[#3C1F14] bg-[#FCEFD8] p-3">
          <div>
            <div className="font-display text-2xl font-bold leading-none text-[#3C1F14] tabular-nums">
              {result.score}
            </div>
            <div className="mt-1 text-[11px] font-bold uppercase tracking-wide text-[#7A5542]">
              Skor
            </div>
          </div>
          <div className="border-x border-[#3C1F14]/20">
            <div className="font-display text-2xl font-bold leading-none text-[#3C1F14] tabular-nums">
              {result.heightCm}
            </div>
            <div className="mt-1 text-[11px] font-bold uppercase tracking-wide text-[#7A5542]">
              Tinggi cm
            </div>
          </div>
          <div>
            <div className="font-display text-2xl font-bold leading-none text-[#3C1F14] tabular-nums">
              {result.totalLayers}
            </div>
            <div className="mt-1 text-[11px] font-bold uppercase tracking-wide text-[#7A5542]">
              Lapis
            </div>
          </div>
        </div>

        {/* Clean unboxed ingredient summary line */}
        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2 text-xs font-bold text-[#5C3D2E] tabular-nums">
          <span>Enak: {result.goodCount}</span>
          <span aria-hidden="true">·</span>
          <span className="text-[#C82A0E]">Cabai: {result.spicyCount}</span>
          <span aria-hidden="true">·</span>
          <span className="text-[#5C3A1B]">Kotor: {result.grossCount}</span>
          <span aria-hidden="true">·</span>
          <span>Rekor: {snap.bestScore}</span>
        </div>

        {/* Actions */}
        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onNext}
            className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-[#3C1F14] bg-[#34A853] px-5 py-3 font-display text-xl font-bold text-white shadow-[0_5px_0_#3C1F14] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-[0_2px_0_#3C1F14]"
          >
            <Play className="h-5 w-5 fill-current" />
            Level {snap.level + 1}
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onRestart}
              className="flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 border-[#3C1F14] bg-[#FFD447] px-3 py-2 font-display text-base font-bold text-[#3C1F14] shadow-[0_3px_0_#3C1F14] transition-transform active:translate-y-0.5"
            >
              <RotateCcw className="h-4 w-4" />
              Ulangi
            </button>
            <button
              type="button"
              onClick={onTitle}
              className="flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 border-[#3C1F14] bg-[#F2E3C9] px-3 py-2 font-display text-base font-bold text-[#3C1F14] shadow-[0_3px_0_#3C1F14] transition-transform active:translate-y-0.5"
            >
              <Home className="h-4 w-4" />
              Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
