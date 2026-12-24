import { CUSTOMERS, CUSTOMER_IDS, type CustomerId } from '../game/types';

interface TitleOverlayProps {
  customerChoice: CustomerId | 'auto';
  bestScore: number;
  onSelectCustomer: (choice: CustomerId | 'auto') => void;
  onStart: () => void;
}

export function TitleOverlay({
  customerChoice,
  bestScore,
  onSelectCustomer,
  onStart,
}: TitleOverlayProps) {
  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-between px-5 py-7 sm:py-9">
      {/* Upper calm sky negative space: bespoke Burger Master inline SVG lockup */}
      <div className="flex flex-col items-center">
        <svg
          viewBox="0 0 540 160"
          className="w-[320px] sm:w-[440px] max-w-[92vw] drop-shadow-[0_6px_0_rgba(60,31,20,0.45)]"
          role="img"
          aria-label="Burger Master"
        >
          {/* Decorative mini bun crown icon */}
          <g transform="translate(270, 24)">
            <path d="M-38 8 C-38 -16 38 -16 38 8 Z" fill="#F29E38" stroke="#3C1F14" strokeWidth="4" strokeLinejoin="round" />
            <ellipse cx="-14" cy="-3" rx="3.2" ry="1.8" fill="#FFF7DA" />
            <ellipse cx="0" cy="-7" rx="3.2" ry="1.8" fill="#FFF7DA" />
            <ellipse cx="15" cy="-3" rx="3.2" ry="1.8" fill="#FFF7DA" />
            <path d="M-40 11 Q-26 17 -13 11 Q0 17 13 11 Q26 17 40 11" fill="none" stroke="#4DC43B" strokeWidth="5.5" strokeLinecap="round" />
            <rect x="-39" y="15" width="78" height="8" rx="4" fill="#6F361C" stroke="#3C1F14" strokeWidth="3.5" />
            <rect x="-36" y="23" width="72" height="5" rx="2.5" fill="#FFC928" />
          </g>

          {/* Wordmark: BURGER */}
          <text
            x="270"
            y="102"
            textAnchor="middle"
            fontFamily="Fredoka, DM Sans, sans-serif"
            fontWeight="700"
            fontSize="74"
            fill="#FFD447"
            stroke="#3C1F14"
            strokeWidth="12"
            strokeLinejoin="round"
            style={{ paintOrder: 'stroke fill' }}
          >
            BURGER
          </text>

          {/* Wordmark: MASTER */}
          <text
            x="270"
            y="148"
            textAnchor="middle"
            fontFamily="Fredoka, DM Sans, sans-serif"
            fontWeight="700"
            fontSize="50"
            letterSpacing="4"
            fill="#FF5A36"
            stroke="#3C1F14"
            strokeWidth="10"
            strokeLinejoin="round"
            style={{ paintOrder: 'stroke fill' }}
          >
            MASTER
          </text>
        </svg>

        {bestScore > 0 && (
          <p className="mt-1 font-display text-sm font-bold tracking-wide text-[#3C1F14]">
            REKOR TERBAIK <span className="tabular-nums">{bestScore}</span>
          </p>
        )}
      </div>

      {/* Bottom anchored controls keeping the 3D showcase burger unobstructed */}
      <div className="pointer-events-auto flex flex-col items-center gap-4">
        {/* Customer selector featuring all uploaded portraits */}
        <div
          className="flex max-w-[358px] flex-wrap items-center justify-center gap-1.5 rounded-2xl border-2 border-[#3C1F14] bg-[#FFF7EA]/95 p-1.5 shadow-[0_4px_0_#3C1F14] sm:max-w-none sm:flex-nowrap"
          role="group"
          aria-label="Pilih pelanggan di ujung lintasan"
        >
          {CUSTOMER_IDS.map((id) => {
            const profile = CUSTOMERS[id];
            const active = customerChoice === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectCustomer(id)}
                className={`flex min-h-[42px] items-center gap-1.5 rounded-xl px-2 py-1 text-xs font-bold transition-transform active:scale-95 whitespace-nowrap shrink-0 cursor-pointer sm:min-h-[44px] sm:gap-2 sm:px-3 sm:py-1.5 sm:text-sm ${
                  active
                    ? 'bg-[#FF6B35] text-white shadow-[0_2px_0_#3C1F14] border border-[#3C1F14]'
                    : 'text-[#3C1F14] hover:bg-[#FCE9C8]'
                }`}
                aria-pressed={active}
              >
                <img
                  src={profile.imageUrl}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="h-7 w-7 rounded-full border border-[#3C1F14] bg-white object-cover object-top sm:h-8 sm:w-8"
                />
                <span>{profile.name}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => onSelectCustomer('auto')}
            className={`min-h-[42px] rounded-xl px-3.5 py-1 text-xs font-bold transition-transform active:scale-95 whitespace-nowrap shrink-0 cursor-pointer sm:min-h-[44px] sm:px-3 sm:py-1.5 sm:text-sm ${
              customerChoice === 'auto'
                ? 'bg-[#34A853] text-white shadow-[0_2px_0_#3C1F14] border border-[#3C1F14]'
                : 'text-[#3C1F14] hover:bg-[#FCE9C8]'
            }`}
            aria-pressed={customerChoice === 'auto'}
          >
            Acak
          </button>
        </div>

        {/* Primary PLAY button */}
        <button
          type="button"
          data-start="true"
          onClick={onStart}
          className="animate-bounce-soft cursor-pointer rounded-2xl border-[3px] border-[#3C1F14] bg-[#FF5A2A] px-14 py-3.5 font-display text-2xl font-bold tracking-wider text-white shadow-[0_6px_0_#3C1F14] transition-transform hover:-translate-y-0.5 active:translate-y-1 active:shadow-[0_2px_0_#3C1F14] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#FFD447]"
        >
          MAIN SEKARANG
        </button>

        {/* Single flat borderless control hint line */}
        <p className="text-xs sm:text-sm font-semibold text-[#3C1F14]/90 drop-shadow-[0_1px_0_rgba(255,248,235,0.9)]">
          Geser / Seret Kiri–Kanan · A/D atau ←/→ · Esc Jeda
        </p>
      </div>
    </div>
  );
}
