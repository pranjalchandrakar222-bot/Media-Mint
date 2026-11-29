import { RefreshCw, WifiOff, X } from 'lucide-react';

interface PWAStatusBannersProps {
  isOffline: boolean;
  updateAvailable: boolean;
  onApplyUpdate: () => void;
  onDismissUpdate: () => void;
}

export function PWAStatusBanners({
  isOffline,
  updateAvailable,
  onApplyUpdate,
  onDismissUpdate,
}: PWAStatusBannersProps) {
  if (!isOffline && !updateAvailable) return null;

  return (
    <>
      {isOffline && (
        <div
          role="status"
          className="w-full bg-amber-600 text-white text-[12.5px] font-semibold px-3 py-2 flex items-center justify-center gap-2 text-center"
        >
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>
            आप ऑफ़लाइन हैं — कैश्ड खबरें उपलब्ध हैं। इंटरनेट वापस आते ही ताज़ा समाचार लोड हो जाएंगे।
          </span>
        </div>
      )}

      {updateAvailable && (
        <div
          role="alert"
          className="fixed bottom-16 md:bottom-5 left-3 right-3 sm:left-auto sm:right-5 sm:max-w-sm z-50 bg-[#0D1B3E] text-white border border-white/15 rounded-2xl shadow-2xl p-3.5 flex items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <p className="text-[13px] font-extrabold leading-snug">
              MediaMintNews का नया संस्करण उपलब्ध है
            </p>
            <p className="text-[11.5px] text-slate-300 mt-0.5">
              ताज़ा अपडेट और बेहतर गति के लिए रीफ्रेश करें।
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onApplyUpdate}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#D90429] hover:bg-[#B80322] text-white text-[12px] font-bold transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Update Now</span>
            </button>
            <button
              type="button"
              onClick={onDismissUpdate}
              aria-label="बंद करें"
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
