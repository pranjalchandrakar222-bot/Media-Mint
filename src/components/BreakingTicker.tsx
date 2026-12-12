import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Zap } from 'lucide-react';
import type { BreakingAlert, SiteSettings } from '../types/cms';
import { formatCleanHeadline } from '../utils/formatters';

interface BreakingTickerProps {
  alerts: BreakingAlert[];
  settings: SiteSettings;
  onSelectAlert: (alert: BreakingAlert) => void;
}

export function BreakingTicker({
  alerts,
  settings,
  onSelectAlert,
}: BreakingTickerProps) {
  const [idx, setIdx] = useState(0);
  const activeAlerts = alerts.filter((a) => a.active);

  const intervalMs =
    settings.tickerSpeed === 'fast'
      ? 4000
      : settings.tickerSpeed === 'slow'
      ? 9000
      : 6000;

  useEffect(() => {
    if (activeAlerts.length <= 1) return;
    const t = window.setInterval(() => {
      setIdx((prev) => (prev + 1) % activeAlerts.length);
    }, intervalMs);
    return () => window.clearInterval(t);
  }, [activeAlerts.length, intervalMs]);

  if (!settings.breakingEnabled || activeAlerts.length === 0) return null;

  const current = activeAlerts[idx % activeAlerts.length];

  return (
    <div className="w-full max-w-[1280px] mx-auto px-2.5 sm:px-5 pt-2.5">
      <div className="w-full overflow-hidden bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl p-1.5 flex items-center justify-between gap-2 sm:gap-2.5 shadow-xs">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 overflow-hidden">
          <div
            className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3.5 py-1 sm:py-1.5 rounded-lg text-white text-[11.5px] sm:text-[14px] font-extrabold whitespace-nowrap shrink-0 shadow-xs"
            style={{ backgroundColor: settings.tickerColor || '#D90429' }}
          >
            <Zap className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-current shrink-0" />
            <span>ब्रेकिंग न्यूज़</span>
          </div>

          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600 font-light hidden sm:inline">
            |
          </span>

          <button
            type="button"
            onClick={() => onSelectAlert(current)}
            className="block text-left min-w-0 flex-1 text-[13px] sm:text-[15px] font-bold text-[#0D1B3E] dark:text-slate-100 hover:text-[#D90429] dark:hover:text-[#F87171] transition-colors truncate"
          >
            {formatCleanHeadline(current.headline)}
          </button>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 pr-0.5">
          <button
            type="button"
            onClick={() =>
              setIdx(
                (prev) => (prev - 1 + activeAlerts.length) % activeAlerts.length
              )
            }
            aria-label="पिछली ब्रेकिंग खबर"
            className="w-6 h-6 sm:w-7 sm:h-7 rounded-md border border-slate-200 dark:border-slate-600 hover:border-[#D90429] text-[#D90429] flex items-center justify-center transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
          <button
            type="button"
            onClick={() => setIdx((prev) => (prev + 1) % activeAlerts.length)}
            aria-label="अगली ब्रेकिंग खबर"
            className="w-6 h-6 sm:w-7 sm:h-7 rounded-md border border-slate-200 dark:border-slate-600 hover:border-[#D90429] text-[#D90429] flex items-center justify-center transition-colors"
          >
            <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
