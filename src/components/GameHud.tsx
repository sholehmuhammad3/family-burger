import { Volume2, VolumeX, Pause, RotateCcw } from 'lucide-react';
import { CUSTOMERS, type HudSnapshot } from '../game/types';

interface GameHudProps {
  snap: HudSnapshot;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
}

export function GameHud({ snap, onToggleMute, onTogglePause, onRestart }: GameHudProps) {
  const customer = CUSTOMERS[snap.customer];
  const pct = Math.round(snap.progress * 100);

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
      {/* Top perimeter cluster: Score/Height left · Track progress center · Utility icons right */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-left score & stack height */}
        <div className="flex flex-col gap-0.5">
          <div className="flex items-baseline gap-2">
            <span className="font-display text-3xl sm:text-4xl font-bold leading-none text-[#FFD447] text-stroke-dark tabular-nums">
              {snap.score}
            </span>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#3C1F14] bg-[#FFF7EA]/90 px-1.5 py-0.5 rounded-md border border-[#3C1F14]">
              LVL {snap.level}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#3C1F14] drop-shadow-[0_1px_0_rgba(255,255,255,0.85)] tabular-nums">
            <span>{snap.layerCount} lapis</span>
            <span aria-hidden="true">·</span>
            <span>{snap.heightCm} cm</span>
            {snap.chiliCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#C82A0E]">{snap.chiliCount} cabai</span>
              </>
            )}
            {snap.grossCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#5C3A1B]">{snap.grossCount} kotor</span>
              </>
            )}
          </div>
        </div>

        {/* Top-center compact progress bar terminating in the uploaded customer avatar */}
        <div className="hidden sm:flex items-center gap-2 pt-1.5">
          <div className="h-3.5 w-44 md:w-56 overflow-hidden rounded-full border-2 border-[#3C1F14] bg-[#FFF7EA]/95 shadow-[0_2px_0_#3C1F14]">
            <div
              className="h-full bg-[#34A853] transition-transform duration-100 ease-out origin-left"
              style={{ transform: `scaleX(${Math.max(0.03, snap.progress)})` }}
            />
          </div>
          <img
            src={customer.imageUrl}
            alt={customer.name}
            referrerPolicy="no-referrer"
            className="h-9 w-9 rounded-full border-2 border-[#3C1F14] bg-white object-cover object-top shadow-[0_2px_0_#3C1F14]"
          />
          <span className="sr-only">{pct}%</span>
        </div>

        {/* Top-right compact square utility icon buttons */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={snap.muted ? 'Nyalakan suara' : 'Matikan suara'}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border-2 border-[#3C1F14] bg-[#FFF7EA] text-[#3C1F14] shadow-[0_3px_0_#3C1F14] transition-transform hover:bg-[#FFE9C2] active:translate-y-0.5 active:shadow-[0_1px_0_#3C1F14]"
          >
            {snap.muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            aria-label="Ulangi level"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border-2 border-[#3C1F14] bg-[#FFF7EA] text-[#3C1F14] shadow-[0_3px_0_#3C1F14] transition-transform hover:bg-[#FFE9C2] active:translate-y-0.5 active:shadow-[0_1px_0_#3C1F14]"
          >
            <RotateCcw className="h-4.5 w-4.5" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePause();
            }}
            aria-label="Jeda permainan"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border-2 border-[#3C1F14] bg-[#FFF7EA] text-[#3C1F14] shadow-[0_3px_0_#3C1F14] transition-transform hover:bg-[#FFE9C2] active:translate-y-0.5 active:shadow-[0_1px_0_#3C1F14]"
          >
            <Pause className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Transient floating callout above center playfield */}
      {snap.lastCallout && (
        <div
          key={snap.lastCallout.id}
          className={`animate-float-pop pointer-events-none fixed left-1/2 top-[24%] font-display text-2xl sm:text-3xl font-bold tracking-wide text-stroke-dark whitespace-nowrap ${
            snap.lastCallout.tone === 'gross'
              ? 'text-[#A3E635]'
              : snap.lastCallout.tone === 'spicy'
                ? 'text-[#FF6B35]'
                : snap.lastCallout.tone === 'hit'
                  ? 'text-[#FF7878]'
                  : snap.lastCallout.tone === 'gate'
                    ? 'text-[#4ADE80]'
                    : 'text-[#FFE26A]'
          }`}
        >
          {snap.lastCallout.text}
        </div>
      )}

      {/* Subtle mobile swipe rail hint before first swipe */}
      {snap.phase === 'playing' && !snap.hasSwiped && (
        <div className="mb-3 flex flex-col items-center gap-1.5">
          <div className="relative h-2 w-40 rounded-full border-2 border-[#3C1F14]/80 bg-[#FFF7EA]/80">
            <div className="animate-swipe-hint absolute left-1/2 top-1/2 -ml-3 -mt-3 h-6 w-6 rounded-full border-2 border-[#3C1F14] bg-[#FF6B35] shadow-[0_2px_0_#3C1F14]" />
          </div>
          <span className="text-xs font-bold text-[#3C1F14] drop-shadow-[0_1px_0_rgba(255,255,255,0.9)]">
            Geser kiri / kanan
          </span>
        </div>
      )}

      {/* Mobile compact progress strip at bottom when swiping */}
      <div className="flex sm:hidden items-center justify-center gap-2 pb-1">
        <div className="h-2.5 w-44 overflow-hidden rounded-full border-2 border-[#3C1F14] bg-[#FFF7EA]/95">
          <div
            className="h-full bg-[#34A853] transition-transform duration-100 ease-out origin-left"
            style={{ transform: `scaleX(${Math.max(0.04, snap.progress)})` }}
          />
        </div>
        <img
          src={customer.imageUrl}
          alt={customer.name}
          referrerPolicy="no-referrer"
          className="h-7 w-7 rounded-full border-2 border-[#3C1F14] bg-white object-cover object-top"
        />
      </div>
    </div>
  );
}
