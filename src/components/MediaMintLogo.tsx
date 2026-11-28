interface MediaMintLogoProps {
  compact?: boolean;
  tagline?: string;
  onClick?: () => void;
  inverted?: boolean;
}

/**
 * Exact MediaMintNews brand mark matching the user's mockup:
 * Double-framed rounded badge (MEDIA / MINT / NEWS) + vertical bar + MediaMintNews wordmark + crimson-dashed Hindi tagline.
 */
export function MediaMintLogo({
  compact = false,
  tagline = 'हर खबर, एक नई नज़र',
  onClick,
  inverted = false,
}: MediaMintLogoProps) {
  const badgeBorder = inverted
    ? 'border-white/90 bg-white/10'
    : 'border-[#0D1B3E] dark:border-slate-200 bg-white dark:bg-[#0F172A]';
  const primaryText = inverted
    ? 'text-white'
    : 'text-[#0D1B3E] dark:text-white';
  const accentBlue = inverted
    ? 'text-sky-300'
    : 'text-[#1D3E8A] dark:text-sky-400';

  const content = (
    <div className="inline-flex items-center gap-2.5 sm:gap-3.5 select-none shrink-0">
      {/* Stacked Double-Border Box Emblem */}
      <div
        className={`relative rounded-xl border-2 ${badgeBorder} p-[2px] shrink-0 ${
          compact ? 'w-[48px] h-[48px]' : 'w-[58px] h-[58px] sm:w-[66px] sm:h-[66px]'
        }`}
      >
        <div
          className={`w-full h-full rounded-[9px] border ${
            inverted
              ? 'border-white/50'
              : 'border-[#0D1B3E]/40 dark:border-slate-500/60'
          } flex flex-col items-center justify-center px-1 leading-none`}
        >
          <span
            className={`font-extrabold tracking-[0.04em] ${primaryText} ${
              compact ? 'text-[9px]' : 'text-[11px] sm:text-[12.5px]'
            }`}
            style={{ fontFamily: 'var(--font-display)' }}
          >
            MEDIA
          </span>
          <span
            className={`font-black tracking-[0.04em] ${accentBlue} ${
              compact ? 'text-[11px] -my-[1px]' : 'text-[13px] sm:text-[15.5px] -my-[1px]'
            }`}
            style={{ fontFamily: 'var(--font-display)' }}
          >
            MINT
          </span>
          <span
            className={`font-bold tracking-[0.18em] ${primaryText} ${
              compact ? 'text-[7px]' : 'text-[8px] sm:text-[9px]'
            }`}
            style={{ fontFamily: 'var(--font-display)' }}
          >
            NEWS
          </span>
          <span
            className={`mt-0.5 border-t ${
              inverted ? 'border-white/40 text-white/80' : 'border-[#D90429]/60 text-[#0D1B3E] dark:text-slate-300'
            } pt-[1px] font-semibold truncate max-w-full ${
              compact ? 'text-[4.5px]' : 'text-[5.5px] sm:text-[6px]'
            }`}
          >
            हर खबर, एक नई नज़र
          </span>
        </div>
      </div>

      {/* Vertical Divider */}
      <div
        aria-hidden="true"
        className={`w-[1.5px] ${
          compact ? 'h-9' : 'h-11 sm:h-12'
        } ${inverted ? 'bg-white/30' : 'bg-[#CBD5E1] dark:bg-slate-700'}`}
      />

      {/* Brand Wordmark + Tagline */}
      <div className="flex flex-col items-start text-left">
        <div
          className={`font-extrabold tracking-tight leading-none whitespace-nowrap ${
            compact ? 'text-[19px]' : 'text-[22px] sm:text-[31px]'
          }`}
          style={{ fontFamily: 'var(--font-display)' }}
        >
          <span className={primaryText}>MediaMint</span>
          <span className="text-[#D90429]">News</span>
        </div>
        <div
          className={`flex items-center gap-1.5 mt-1 whitespace-nowrap ${
            compact ? 'text-[10px]' : 'text-[11px] sm:text-[13.5px]'
          }`}
        >
          <span aria-hidden="true" className="w-3 sm:w-4 h-[1.5px] bg-[#D90429]" />
          <span
            className={`font-bold ${
              inverted ? 'text-slate-200' : 'text-[#0D1B3E] dark:text-slate-200'
            }`}
          >
            {tagline}
          </span>
          <span aria-hidden="true" className="w-3 sm:w-4 h-[1.5px] bg-[#D90429]" />
        </div>
      </div>
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D90429] rounded-lg"
        aria-label="MediaMintNews होम"
      >
        {content}
      </button>
    );
  }

  return content;
}
