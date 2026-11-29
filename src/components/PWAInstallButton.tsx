import { CheckCircle2, Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant: 'header' | 'drawer' | 'footer';
  className?: string;
}

export function PWAInstallButton({ variant, className = '' }: PWAInstallButtonProps) {
  const {
    isStandalone,
    isIOS,
    canPromptNatively,
    installing,
    justInstalled,
    showGuideModal,
    closeGuideModal,
    triggerInstall,
  } = usePWAInstall();

  // Hide install triggers when already running as an installed standalone PWA
  if (isStandalone && !justInstalled) {
    return null;
  }

  return (
    <>
      {justInstalled ? (
        <span
          className={`inline-flex items-center gap-1.5 text-[11.5px] font-bold text-emerald-400 ${className}`}
        >
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>App इंस्टॉल हो गया</span>
        </span>
      ) : variant === 'header' ? (
        <button
          type="button"
          onClick={() => void triggerInstall()}
          disabled={installing}
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-[11px] sm:text-[11.5px] font-bold text-white transition-colors whitespace-nowrap disabled:opacity-60 ${className}`}
          title="MediaMintNews ऐप इंस्टॉल करें"
        >
          <Download className="w-3 h-3 shrink-0" />
          <span>{installing ? 'इंस्टॉल...' : 'Install App'}</span>
        </button>
      ) : variant === 'drawer' ? (
        <button
          type="button"
          onClick={() => void triggerInstall()}
          disabled={installing}
          className={`w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-bold flex items-center justify-center gap-2 shadow-xs transition-colors disabled:opacity-60 ${className}`}
        >
          <Smartphone className="w-4 h-4 shrink-0" />
          <span>
            {installing
              ? 'ऐप इंस्टॉल हो रहा है...'
              : 'MediaMintNews ऐप इंस्टॉल करें'}
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void triggerInstall()}
          disabled={installing}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-bold w-fit transition-colors disabled:opacity-60 ${className}`}
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>{installing ? 'इंस्टॉल हो रहा है...' : 'Install App (होम स्क्रीन पर जोड़ें)'}</span>
        </button>
      )}

      {/* iOS Safari & Fallback Browser Installation Guide Modal */}
      {showGuideModal && (
        <div
          className="fixed inset-0 z-[70] bg-black/60 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeGuideModal();
          }}
        >
          <div className="w-full max-w-md bg-white dark:bg-[#1E293B] text-[#0D1B3E] dark:text-slate-100 rounded-2xl shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-700">
            <div className="px-5 py-4 bg-[#0D1B3E] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-emerald-400" />
                <h3 className="text-[16px] font-extrabold">
                  MediaMintNews ऐप इंस्टॉल करें
                </h3>
              </div>
              <button
                type="button"
                onClick={closeGuideModal}
                aria-label="बंद करें"
                className="p-1 text-white/80 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-[13.5px] leading-relaxed">
              {isIOS ? (
                <>
                  <p className="text-slate-600 dark:text-slate-300">
                    iPhone / iPad पर <strong>MediaMintNews</strong> को होम स्क्रीन पर ऐप की तरह जोड़ने के लिए Safari में नीचे दिए गए चरण अपनाएँ:
                  </p>
                  <ol className="space-y-2.5 text-slate-700 dark:text-slate-200">
                    <li className="flex items-start gap-2.5">
                      <span className="w-6 h-6 rounded-full bg-[#0D1B3E] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        1
                      </span>
                      <span>
                        नीचे ब्राउज़र बार में{' '}
                        <strong className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                          <Share className="w-3.5 h-3.5 text-sky-600" /> Share
                        </strong>{' '}
                        आइकन पर टैप करें।
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="w-6 h-6 rounded-full bg-[#0D1B3E] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        2
                      </span>
                      <span>
                        मेनू में नीचे स्क्रॉल करें और{' '}
                        <strong className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                          <PlusSquare className="w-3.5 h-3.5 text-[#D90429]" /> Add to Home Screen
                        </strong>{' '}
                        चुनें।
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="w-6 h-6 rounded-full bg-[#0D1B3E] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        3
                      </span>
                      <span>
                        ऊपर दाएँ कोने में <strong>Add</strong> पर टैप करें। MediaMintNews आइकन आपकी होम स्क्रीन पर जुड़ जाएगा।
                      </span>
                    </li>
                  </ol>
                </>
              ) : (
                <>
                  <p className="text-slate-600 dark:text-slate-300">
                    {canPromptNatively
                      ? 'नीचे दिए गए बटन से ऐप को सीधे इंस्टॉल करें।'
                      : 'आपका वर्तमान ब्राउज़र स्वचालित इंस्टॉल प्रॉम्प्ट अभी नहीं दिखा रहा है (या ऐप पहले से इंस्टॉल है)। आप इसे मैन्युअल रूप से जोड़ सकते हैं:'}
                  </p>
                  <ul className="space-y-2 text-slate-700 dark:text-slate-200 list-disc pl-5">
                    <li>
                      <strong>Android Chrome / Edge:</strong> ऊपर दाएँ <strong>⋮ (मेनू)</strong> पर टैप करें → <strong>Install app</strong> या <strong>Add to Home screen</strong> चुनें।
                    </li>
                    <li>
                      <strong>Desktop Chrome / Edge:</strong> एड्रेस बार के दाएँ कोने में <strong>Install (⊕ / कंप्यूटर आइकन)</strong> पर क्लिक करें।
                    </li>
                  </ul>
                </>
              )}

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={closeGuideModal}
                  className="px-4 py-2 rounded-lg bg-[#0D1B3E] hover:bg-[#D90429] text-white text-[13px] font-bold transition-colors"
                >
                  समझ गया
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
