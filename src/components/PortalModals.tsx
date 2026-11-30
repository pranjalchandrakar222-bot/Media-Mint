import { useState } from 'react';
import {
  Bell,
  Bookmark,
  CheckCircle2,
  LogOut,
  Megaphone,
  Play,
  Send,
  ShieldCheck,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import type { Article, BreakingAlert, UserProfile } from '../types/cms';
import { formatRelativeTime, isSafeHttpUrl } from '../utils/formatters';

/* 1. Breaking Alerts & Push Notification Drawer */
interface AlertDrawerProps {
  open: boolean;
  onClose: () => void;
  alerts: BreakingAlert[];
  pushEnabled: boolean;
  soundEnabled: boolean;
  permissionState: NotificationPermission | 'unsupported';
  onRequestPermission: () => Promise<void>;
  onToggleSound: () => void;
  onSendTestAlert: () => Promise<void>;
  onSelectAlert: (alert: BreakingAlert) => void;
}

export function AlertDrawer({
  open,
  onClose,
  alerts,
  pushEnabled,
  soundEnabled,
  permissionState,
  onRequestPermission,
  onToggleSound,
  onSendTestAlert,
  onSelectAlert,
}: AlertDrawerProps) {
  const [testing, setTesting] = useState(false);
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex justify-end"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[420px] bg-white dark:bg-[#0F172A] h-full shadow-2xl flex flex-col">
        <div className="px-5 py-4 bg-[#0D1B3E] text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-[#F87171]" />
            <h2 className="text-[18px] font-extrabold">ब्रेकिंग न्यूज़ अलर्ट</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="बंद करें"
            className="p-1.5 text-white/80 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[14px] font-bold text-[#0D1B3E] dark:text-white">
                ब्राउज़र पुश नोटिफिकेशन
              </span>
              {permissionState === 'granted' && pushEnabled ? (
                <span className="inline-flex items-center gap-1 text-[12px] font-bold text-emerald-600">
                  <CheckCircle2 className="w-4 h-4" /> सक्रिय
                </span>
              ) : null}
            </div>

            <p className="text-[12.5px] text-slate-600 dark:text-slate-300">
              छत्तीसगढ़, देश और दुनिया के ताज़ा ब्रेकिंग अलर्ट तुरंत प्राप्त करने के लिए नोटिफिकेशन चालू करें।
            </p>

            <div className="flex flex-wrap gap-2">
              {permissionState !== 'granted' && permissionState !== 'unsupported' && (
                <button
                  type="button"
                  onClick={() => void onRequestPermission()}
                  className="px-3.5 py-2 rounded-lg bg-[#D90429] hover:bg-[#B80322] text-white text-[12.5px] font-bold"
                >
                  पुश अलर्ट चालू करें
                </button>
              )}
              <button
                type="button"
                onClick={onToggleSound}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-[12.5px] font-semibold text-[#0D1B3E] dark:text-slate-100"
              >
                {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                <span>{soundEnabled ? 'ध्वनि चालू' : 'ध्वनि बंद'}</span>
              </button>
              <button
                type="button"
                disabled={testing}
                onClick={async () => {
                  setTesting(true);
                  await onSendTestAlert();
                  setTesting(false);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0D1B3E] text-white text-[12.5px] font-bold hover:bg-[#1E3A8A]"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>{testing ? 'भेजा जा रहा...' : 'टेस्ट अलर्ट'}</span>
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-[14px] font-extrabold text-[#0D1B3E] dark:text-white">
              हालिया ब्रेकिंग अलर्ट ({alerts.length})
            </h3>
            {alerts.map((alert) => (
              <button
                key={alert.id}
                type="button"
                onClick={() => {
                  onSelectAlert(alert);
                  onClose();
                }}
                className="w-full text-left p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#D90429] bg-white dark:bg-[#1E293B] transition-colors"
              >
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="text-[#D90429]">{alert.location}</span>
                  <span className="text-slate-400">
                    {formatRelativeTime(alert.timestamp)}
                  </span>
                </div>
                <p className="text-[14px] font-bold text-[#0D1B3E] dark:text-white mt-1 leading-snug">
                  {alert.headline}
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* 2. Citizen Journalism & Correction Report Modal */
interface CitizenModalProps {
  open: boolean;
  mode: 'citizen_news' | 'correction';
  article?: Article | null;
  currentUser: FirebaseUser | null;
  onClose: () => void;
  onRequestLogin: () => void;
  onSubmit: (payload: {
    type: 'citizen_news' | 'correction';
    headline: string;
    details: string;
    location: string;
    articleId?: string;
  }) => Promise<void>;
}

export function CitizenModal({
  open,
  mode,
  article,
  currentUser,
  onClose,
  onRequestLogin,
  onSubmit,
}: CitizenModalProps) {
  const [headline, setHeadline] = useState(
    mode === 'correction' && article ? `सुधार: ${article.title.slice(0, 120)}` : ''
  );
  const [location, setLocation] = useState('महासमुंद, छत्तीसगढ़');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  if (!open) return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (headline.trim().length < 4 || details.trim().length < 5) return;
    setSubmitting(true);
    try {
      await onSubmit({
        type: mode,
        headline: headline.trim(),
        details: details.trim(),
        location: location.trim() || 'छत्तीसगढ़',
        articleId: article?.id,
      });
      setDone(true);
      setTimeout(() => {
        setDone(false);
        setHeadline('');
        setDetails('');
        onClose();
      }, 1500);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-white dark:bg-[#1E293B] rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-[#0D1B3E] text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-[#F87171]" />
            <h2 className="text-[17px] font-extrabold">
              {mode === 'correction'
                ? 'खबर में त्रुटि सुधार रिपोर्ट करें'
                : 'नागरिक पत्रकारिता — अपनी खबर भेजें'}
            </h2>
          </div>
          <button type="button" onClick={onClose} aria-label="बंद करें">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5">
          {!currentUser ? (
            <div className="text-center py-6 space-y-3">
              <p className="text-[14px] text-slate-600 dark:text-slate-300">
                प्रामाणिकता सुनिश्चित करने के लिए कृपया अपने Google खाते से साइन-इन करें। आपकी रिपोर्ट सीधे संपादक समीक्षा डेस्क पर जाएगी।
              </p>
              <button
                type="button"
                onClick={onRequestLogin}
                className="px-5 py-2.5 rounded-xl bg-[#D90429] text-white text-[14px] font-bold hover:bg-[#B80322]"
              >
                Google से साइन-इन करें
              </button>
            </div>
          ) : done ? (
            <div className="py-8 text-center text-emerald-600 font-bold">
              <CheckCircle2 className="w-10 h-10 mx-auto mb-2" />
              आपकी रिपोर्ट संपादकीय डेस्क को सफलतापूर्वक भेज दी गई है!
            </div>
          ) : (
            <form onSubmit={(e) => void handleSend(e)} className="space-y-3.5">
              <div>
                <label className="block text-[12.5px] font-bold text-[#0D1B3E] dark:text-slate-200 mb-1">
                  शीर्षक / विषय
                </label>
                <input
                  type="text"
                  required
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="संक्षिप्त शीर्षक लिखें..."
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[14px] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[12.5px] font-bold text-[#0D1B3E] dark:text-slate-200 mb-1">
                  स्थान / जिला
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[14px] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[12.5px] font-bold text-[#0D1B3E] dark:text-slate-200 mb-1">
                  विस्तृत जानकारी
                </label>
                <textarea
                  rows={4}
                  required
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="पूरी घटना या सुधार का विवरण लिखें..."
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[14px] dark:text-white"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-[#D90429] hover:bg-[#B80322] text-white font-bold text-[14px] inline-flex items-center justify-center gap-2"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? 'भेजा जा रहा है...' : 'संपादक को भेजें'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

/* 3. Video Player Modal */
export function VideoPlayerModal({
  article,
  onClose,
  onReadFull,
}: {
  article: Article | null;
  onClose: () => void;
  onReadFull: (article: Article) => void;
}) {
  if (!article) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl bg-[#0F172A] text-white rounded-2xl overflow-hidden shadow-2xl border border-slate-700">
        <div className="px-5 py-3.5 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2 py-0.5 rounded bg-[#D90429] text-[11px] font-bold shrink-0">
              वीडियो न्यूज़
            </span>
            <h3 className="text-[15px] font-bold truncate">{article.title}</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="aspect-video bg-black relative">
          {article.videoUrl && isSafeHttpUrl(article.videoUrl) ? (
            <iframe
              src={article.videoUrl}
              title={article.title}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
              <Play className="w-12 h-12 text-[#D90429] mb-2" />
              <p className="text-sm text-slate-300">{article.summary}</p>
            </div>
          )}
        </div>

        <div className="p-4 flex flex-wrap items-center justify-between gap-3 bg-[#1E293B]">
          <p className="text-[13px] text-slate-300 line-clamp-1 flex-1">
            {article.summary}
          </p>
          <button
            type="button"
            onClick={() => {
              onReadFull(article);
              onClose();
            }}
            className="px-4 py-2 rounded-lg bg-[#D90429] hover:bg-[#B80322] text-white text-[13px] font-bold shrink-0"
          >
            पूरी रिपोर्ट पढ़ें
          </button>
        </div>
      </div>
    </div>
  );
}

/* 4. Reader Account / Profile Modal */
export function ReaderProfileModal({
  open,
  currentUser,
  userProfile,
  isAdmin,
  bookmarkCount,
  onClose,
  onGoogleLogin,
  onLogout,
  onOpenBookmarks,
}: {
  open: boolean;
  currentUser: FirebaseUser | null;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  bookmarkCount: number;
  onClose: () => void;
  onGoogleLogin: () => Promise<void>;
  onLogout: () => Promise<void>;
  onOpenBookmarks: () => void;
  onOpenAdmin?: () => void;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white dark:bg-[#1E293B] rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-[#0D1B3E] text-white flex items-center justify-between">
          <h2 className="text-[17px] font-extrabold">
            {currentUser ? 'मेरा MediaMintNews खाता' : 'पाठक लॉगिन (वैकल्पिक)'}
          </h2>
          <button type="button" onClick={onClose}>
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {!currentUser ? (
            <div className="text-center space-y-4 py-3">
              <p className="text-[14px] text-slate-600 dark:text-slate-300 leading-relaxed">
                सार्वजनिक खबरें पढ़ने के लिए लॉगिन अनिवार्य नहीं है। पसंदीदा खबरें सेव करने, टिप्पणियाँ करने और समाचार अलर्ट सिंक करने के लिए Google से साइन-इन करें।
              </p>
              <button
                type="button"
                onClick={() => void onGoogleLogin()}
                className="w-full py-3 rounded-xl bg-[#D90429] hover:bg-[#B80322] text-white font-bold text-[14px]"
              >
                Google से साइन-इन करें
              </button>
              <a
                href="/admin"
                target="_blank"
                rel="noopener noreferrer"
                onClick={onClose}
                className="block w-full py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-[13px] font-bold text-[#0D1B3E] dark:text-white text-center hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Open Admin Panel (नए टैब में /admin)
              </a>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#0F172A]">
                {currentUser.photoURL && (
                  <img
                    src={currentUser.photoURL}
                    alt={currentUser.displayName || 'User'}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-full"
                  />
                )}
                <div className="min-w-0">
                  <p className="font-bold text-[#0D1B3E] dark:text-white truncate">
                    {currentUser.displayName}
                  </p>
                  <p className="text-[12px] text-slate-500 truncate">
                    {currentUser.email}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onOpenBookmarks();
                    onClose();
                  }}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-left hover:border-[#D90429]"
                >
                  <Bookmark className="w-4 h-4 text-[#D90429] mb-1" />
                  <p className="text-[13px] font-bold text-[#0D1B3E] dark:text-white">
                    सेव खबरें ({bookmarkCount})
                  </p>
                </button>
                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                  <p className="text-[12px] text-slate-500">पठन इतिहास</p>
                  <p className="text-[16px] font-extrabold text-[#0D1B3E] dark:text-white tabular-nums mt-0.5">
                    {userProfile?.readingHistory?.length || 0} लेख
                  </p>
                </div>
              </div>

              {isAdmin && (
                <a
                  href="/admin"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={onClose}
                  className="w-full py-2.5 rounded-xl bg-[#0D1B3E] hover:bg-[#1E3A8A] text-white font-bold text-[13.5px] inline-flex items-center justify-center gap-2"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>MediaMintNews Admin CMS (नया टैब)</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => {
                  void onLogout();
                  onClose();
                }}
                className="w-full py-2.5 rounded-xl border border-red-200 text-[#D90429] font-bold text-[13.5px] inline-flex items-center justify-center gap-2 hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <LogOut className="w-4 h-4" />
                <span>लॉगआउट करें</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
