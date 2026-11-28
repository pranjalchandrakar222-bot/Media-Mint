import { ArrowUpRight, BellRing, X } from 'lucide-react';
import type { BreakingAlert, Category, LanguageMode } from '../types/cms';
import { formatRelativeTime, getCategoryName } from '../utils/formatters';

interface BreakingToastProps {
  alert: BreakingAlert | null;
  categories: Category[];
  language?: LanguageMode;
  onDismiss: () => void;
  onRead: (alert: BreakingAlert) => void;
}

export function BreakingToast({
  alert,
  categories,
  language = 'hi',
  onDismiss,
  onRead,
}: BreakingToastProps) {
  if (!alert) return null;

  return (
    <aside
      role="alert"
      aria-live="assertive"
      className="fixed bottom-18 md:bottom-5 right-4 sm:right-5 z-50 w-[min(410px,calc(100vw-2rem))] bg-[#0D1B3E] text-white border border-[#D90429]/60 rounded-2xl shadow-2xl p-4 transition-all duration-200 no-print"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 text-[11.5px] font-bold flex-wrap">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#D90429] text-white">
            <BellRing className="w-3 h-3 shrink-0" />
            <span>ब्रेकिंग अलर्ट</span>
          </span>
          <span className="text-slate-300">
            {getCategoryName(alert.category, categories, language)}
          </span>
          <span aria-hidden="true" className="text-white/30">·</span>
          <span className="text-slate-400 tabular-nums">
            {formatRelativeTime(alert.timestamp, language)}
          </span>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="अलर्ट बंद करें"
          className="text-slate-400 hover:text-white p-1 -mt-1 -mr-1 rounded transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <h3 className="text-[15.5px] font-extrabold leading-snug text-white mt-2">
        {alert.headline}
      </h3>
      {alert.summary && (
        <p className="text-[12.5px] text-slate-300 leading-relaxed mt-1 line-clamp-2">
          {alert.summary}
        </p>
      )}

      <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between gap-2">
        <span className="text-[11.5px] text-amber-300 font-semibold truncate">
          {alert.location}
        </span>
        <button
          type="button"
          onClick={() => {
            onRead(alert);
            onDismiss();
          }}
          className="inline-flex items-center gap-1 text-[12.5px] font-bold text-white hover:text-[#FCA5A5] transition-colors shrink-0"
        >
          <span>पूरी ख़बर पढ़ें</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </aside>
  );
}
