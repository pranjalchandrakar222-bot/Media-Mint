import { useState } from 'react';
import { ArrowLeft, Lock, LogOut, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import { MediaMintLogo } from '../MediaMintLogo';

interface AdminLoginPageProps {
  currentUser: FirebaseUser | null;
  isAdmin: boolean;
  authLoading: boolean;
  onGoogleLogin: () => Promise<void>;
  onLogout: () => Promise<void>;
  onBackToSite: () => void;
  onEnterAdmin: () => void;
}

export function AdminLoginPage({
  currentUser,
  isAdmin,
  authLoading,
  onGoogleLogin,
  onLogout,
  onBackToSite,
  onEnterAdmin,
}: AdminLoginPageProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleLogin = async () => {
    setErrorMsg(null);
    setSigningIn(true);
    try {
      await onGoogleLogin();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Google साइन-इन पूरा नहीं हो सका। कृपया पुनः प्रयास करें।'
      );
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6FA] dark:bg-[#0B1120] flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-[#1E293B] rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
        {/* Top Navy Header */}
        <div className="bg-[#0D1B3E] px-6 py-5 text-white flex items-center justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
              <Lock className="w-3.5 h-3.5" />
              <span>Secure Newsroom CMS</span>
            </span>
            <h1 className="text-[20px] font-extrabold mt-0.5">
              MediaMintNews Admin Login
            </h1>
          </div>
          <span className="text-[11px] font-mono bg-white/10 px-2.5 py-1 rounded-md text-slate-200">
            /admin/login
          </span>
        </div>

        <div className="p-6 sm:p-7 space-y-6">
          <div className="flex justify-center">
            <MediaMintLogo />
          </div>

          {authLoading ? (
            <div className="py-8 text-center text-sm text-slate-500">
              सत्यापन जांचा जा रहा है...
            </div>
          ) : currentUser && isAdmin ? (
            <div className="space-y-4 text-center">
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900">
                <ShieldCheck className="w-8 h-8 text-emerald-600 mx-auto mb-1.5" />
                <p className="text-[14px] font-bold text-[#0D1B3E] dark:text-white">
                  स्वागत है, {currentUser.displayName}
                </p>
                <p className="text-[12px] text-slate-600 dark:text-slate-300 mt-0.5">
                  {currentUser.email} — सत्यापित एडमिन एक्सेस
                </p>
              </div>
              <button
                type="button"
                onClick={onEnterAdmin}
                className="w-full py-3 rounded-xl bg-[#D90429] hover:bg-[#B80322] text-white font-bold text-[14.5px] transition-colors"
              >
                Admin CMS Dashboard खोलें
              </button>
            </div>
          ) : currentUser && !isAdmin ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-left">
                <div className="flex items-center gap-2 text-[#D90429] font-bold text-[14px]">
                  <ShieldAlert className="w-5 h-5 shrink-0" />
                  <span>एडमिन अनुमति आवश्यक है</span>
                </div>
                <p className="text-[13px] text-slate-700 dark:text-slate-300 mt-2 leading-relaxed">
                  आप <strong>{currentUser.email}</strong> से साइन-इन हैं, लेकिन इस खाते को अभी एडमिन या संपादक भूमिका आवंटित नहीं की गई है।
                </p>
                <p className="text-[11.5px] text-slate-500 mt-2 font-mono break-all">
                  UID: {currentUser.uid}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void onLogout()}
                className="w-full py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-[13.5px] font-bold text-[#0D1B3E] dark:text-white inline-flex items-center justify-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <LogOut className="w-4 h-4" />
                <span>दूसरे एडमिन खाते से लॉगिन करें</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-[13.5px] text-slate-600 dark:text-slate-300 text-center leading-relaxed">
                MediaMintNews के संपादक, रिपोर्टर और एडमिन अपने अधिकृत Google खाते से लॉगिन करके खबरें प्रकाशित, संपादित और मैनेज कर सकते हैं।
              </p>

              {errorMsg && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-[12.5px] text-[#D90429]">
                  {errorMsg}
                </div>
              )}

              <button
                type="button"
                disabled={signingIn}
                onClick={() => void handleLogin()}
                className="w-full py-3 rounded-xl bg-[#D90429] hover:bg-[#B80322] text-white font-extrabold text-[15px] shadow-sm transition-colors disabled:opacity-60"
              >
                {signingIn
                  ? 'Google सत्यापन हो रहा है...'
                  : 'Google खाते से Admin Login करें'}
              </button>

              <p className="text-[11.5px] text-slate-500 text-center">
                रोल-आधारित सुरक्षा (RBAC) एवं Firebase Authentication द्वारा संरक्षित
              </p>
            </div>
          )}

          <div className="pt-4 border-t border-slate-200 dark:border-slate-700 text-center">
            <button
              type="button"
              onClick={onBackToSite}
              className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#0D1B3E] dark:text-slate-200 hover:text-[#D90429]"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>MediaMintNews पब्लिक वेबसाइट पर वापस जाएं</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
