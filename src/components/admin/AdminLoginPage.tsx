import { useState } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  Lock,
  LogOut,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import { SUPER_ADMIN_EMAIL } from '../../firebase';
import { MediaMintLogo } from '../MediaMintLogo';

interface AdminLoginPageProps {
  currentUser: FirebaseUser | null;
  isAdmin: boolean;
  authLoading: boolean;
  onGoogleLogin: () => Promise<void>;
  onGoogleRedirectLogin?: () => Promise<void>;
  onLogout: () => Promise<void>;
  onBackToSite: () => void;
  onEnterAdmin: () => void;
}

export function AdminLoginPage({
  currentUser,
  isAdmin,
  authLoading,
  onGoogleLogin,
  onGoogleRedirectLogin,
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

  const handleRedirectLogin = async () => {
    if (!onGoogleRedirectLogin) return;
    setErrorMsg(null);
    setSigningIn(true);
    try {
      await onGoogleRedirectLogin();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'रीडायरेक्ट साइन-इन शुरू नहीं हो सका।'
      );
      setSigningIn(false);
    }
  };

  const handleSwitchAccount = async () => {
    setErrorMsg(null);
    setSigningIn(true);
    try {
      await onLogout();
      await onGoogleLogin();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'खाता स्विच नहीं हो सका। कृपया पुनः प्रयास करें।'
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
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 space-y-1.5">
                <ShieldCheck className="w-8 h-8 text-emerald-600 mx-auto" />
                <p className="text-[14px] font-bold text-[#0D1B3E] dark:text-white">
                  स्वागत है, {currentUser.displayName || 'Super Admin'}
                </p>
                <p className="text-[12px] text-slate-700 dark:text-slate-200">
                  Authorized Account:{' '}
                  <strong className="font-mono">{SUPER_ADMIN_EMAIL}</strong>
                </p>
                <p className="text-[12px] font-bold text-emerald-700 dark:text-emerald-300">
                  Role: Super Admin (सत्यापित एकमात्र स्वामी)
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
                  <span>प्रवेश अस्वीकृत (Unauthorized Account)</span>
                </div>
                <p className="text-[13px] text-slate-700 dark:text-slate-300 mt-2 leading-relaxed">
                  वर्तमान लॉगिन खाता:{' '}
                  <strong className="font-mono">
                    {currentUser.email || 'अज्ञात खाता'}
                  </strong>
                  । सुरक्षा नीति के अनुसार MediaMintNews Admin CMS केवल एकमात्र
                  अधिकृत सत्यापित सुपर एडमिन Google खाते के लिए लॉक है।
                </p>
                {!currentUser.emailVerified && (
                  <p className="text-[12px] text-amber-700 dark:text-amber-300 mt-2 font-semibold">
                    नोट: ईमेल सत्यापन (Email Verification) भी अनिवार्य है।
                  </p>
                )}
              </div>

              {errorMsg && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-[12.5px] text-[#D90429]">
                  {errorMsg}
                </div>
              )}

              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={() => void handleSwitchAccount()}
                  className="w-full py-2.5 rounded-xl bg-[#D90429] hover:bg-[#B80322] text-white text-[13.5px] font-bold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>
                    {signingIn
                      ? 'खाता स्विच हो रहा है...'
                      : 'अधिकृत Google खाते से स्विच करें'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={() => void onLogout()}
                  className="w-full py-2.5 rounded-xl bg-[#0D1B3E] hover:bg-[#1D3E8A] text-white text-[13.5px] font-bold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                >
                  <LogOut className="w-4 h-4" />
                  <span>लॉगआउट करें</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-[13.5px] text-slate-600 dark:text-slate-300 text-center leading-relaxed">
                MediaMintNews Admin CMS केवल अधिकृत सत्यापित सुपर एडमिन Google
                खाते के लिए सुरक्षित रूप से लॉक है।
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
                  : 'अधिकृत Google खाते से Admin Login करें'}
              </button>

              {onGoogleRedirectLogin && (
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={() => void handleRedirectLogin()}
                  className="w-full py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-[12.5px] font-bold text-[#0D1B3E] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-60"
                >
                  पॉपअप ब्लॉक है? रीडायरेक्ट साइन-इन का उपयोग करें
                </button>
              )}

              <p className="text-[11.5px] text-slate-500 text-center">
                सख्त एकल-एडमिन Firebase Auth एवं सर्वर-साइड Firestore Security
                Rules द्वारा संरक्षित
              </p>
            </div>
          )}

          <div className="pt-4 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={onBackToSite}
              className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#0D1B3E] dark:text-slate-200 hover:text-[#D90429]"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>वेबसाइट पर वापस जाएं</span>
            </button>
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[12px] font-bold text-slate-500 hover:text-[#0D1B3E] dark:text-slate-400 dark:hover:text-white"
            >
              <span>पब्लिक साइट (नया टैब)</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
