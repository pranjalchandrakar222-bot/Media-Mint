import { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  FIREBASE_AUTH_PROVIDERS_URL,
  FIREBASE_AUTH_SETTINGS_URL,
  SUPER_ADMIN_EMAIL,
} from '../../firebase';
import { MediaMintLogo } from '../MediaMintLogo';

interface AdminLoginPageProps {
  currentUser: FirebaseUser | null;
  isAdmin: boolean;
  authLoading: boolean;
  onGoogleLogin: () => Promise<void>;
  onGoogleRedirectLogin?: () => Promise<void>;
  onEmailPasswordLogin?: (email: string, password: string) => Promise<void>;
  onPasswordReset?: (email: string) => Promise<void>;
  onResendVerification?: () => Promise<void>;
  onRefreshAuth?: () => Promise<void>;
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
  onEmailPasswordLogin,
  onPasswordReset,
  onResendVerification,
  onRefreshAuth,
  onLogout,
  onBackToSite,
  onEnterAdmin,
}: AdminLoginPageProps) {
  const [loginMethod, setLoginMethod] = useState<'password' | 'google'>('password');
  const [email, setEmail] = useState(SUPER_ADMIN_EMAIL);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onEmailPasswordLogin) return;
    setErrorMsg(null);
    setErrorCode(null);
    setInfoMsg(null);
    setSigningIn(true);
    try {
      await onEmailPasswordLogin(email.trim(), password);
      setPassword('');
    } catch (err) {
      const code = (err as { code?: string })?.code || null;
      setErrorCode(code);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'ईमेल व पासवर्ड से लॉगिन पूरा नहीं हो सका। कृपया पुनः प्रयास करें।'
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!onPasswordReset) return;
    setErrorMsg(null);
    setErrorCode(null);
    setInfoMsg(null);
    setResetting(true);
    try {
      await onPasswordReset(email.trim());
      setInfoMsg(
        `पासवर्ड रीसेट / सेटअप लिंक ${email.trim()} पर भेज दिया गया है। अपना इनबॉक्स या स्पैम फ़ोल्डर जांचें और नया पासवर्ड सेट करें।`
      );
    } catch (err) {
      const code = (err as { code?: string })?.code || null;
      setErrorCode(code);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'पासवर्ड रीसेट ईमेल नहीं भेजा जा सका। कृपया पुनः प्रयास करें।'
      );
    } finally {
      setResetting(false);
    }
  };

  const handleLogin = async () => {
    setErrorMsg(null);
    setErrorCode(null);
    setInfoMsg(null);
    setSigningIn(true);
    try {
      await onGoogleLogin();
    } catch (err) {
      const code = (err as { code?: string })?.code || null;
      setErrorCode(code);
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
    setErrorCode(null);
    setInfoMsg(null);
    setSigningIn(true);
    try {
      await onGoogleRedirectLogin();
    } catch (err) {
      const code = (err as { code?: string })?.code || null;
      setErrorCode(code);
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
    setErrorCode(null);
    setInfoMsg(null);
    setSigningIn(true);
    try {
      await onLogout();
      if (loginMethod === 'google') {
        await onGoogleLogin();
      }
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

  const handleSendVerification = async () => {
    if (!onResendVerification) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setVerifying(true);
    try {
      await onResendVerification();
      setInfoMsg(
        'सत्यापन ईमेल भेज दिया गया है। ईमेल में दिए लिंक पर क्लिक करने के बाद नीचे "सत्यापन दोबारा जांचें" दबाएं।'
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'सत्यापन ईमेल नहीं भेजा जा सका।'
      );
    } finally {
      setVerifying(false);
    }
  };

  const isSuperAdminUnverified =
    Boolean(currentUser) &&
    currentUser?.email?.trim().toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase() &&
    !currentUser?.emailVerified;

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

        <div className="p-6 sm:p-7 space-y-5">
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
                  <span>
                    {isSuperAdminUnverified
                      ? 'ईमेल सत्यापन आवश्यक (Email Verification Pending)'
                      : 'प्रवेश अस्वीकृत (Unauthorized Account)'}
                  </span>
                </div>
                <p className="text-[13px] text-slate-700 dark:text-slate-300 mt-2 leading-relaxed">
                  वर्तमान लॉगिन खाता:{' '}
                  <strong className="font-mono">
                    {currentUser.email || 'अज्ञात खाता'}
                  </strong>
                  ।{' '}
                  {isSuperAdminUnverified
                    ? 'यह अधिकृत सुपर एडमिन ईमेल है, लेकिन Firebase में आपका ईमेल अभी Verified नहीं है। कृपया ईमेल सत्यापित करें।'
                    : 'सुरक्षा नीति के अनुसार MediaMintNews Admin CMS केवल एकमात्र अधिकृत सत्यापित सुपर एडमिन खाते के लिए लॉक है।'}
                </p>
              </div>

              {infoMsg && (
                <div
                  role="status"
                  className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[12.5px] text-emerald-800 dark:text-emerald-200 flex items-start gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{infoMsg}</span>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-50 border border-red-200 text-[12.5px] text-[#D90429]"
                >
                  {errorMsg}
                </div>
              )}

              <div className="space-y-2.5">
                {isSuperAdminUnverified && onResendVerification && (
                  <>
                    <button
                      type="button"
                      disabled={verifying}
                      onClick={() => void handleSendVerification()}
                      className="w-full py-2.5 rounded-xl bg-[#D90429] hover:bg-[#B80322] text-white text-[13.5px] font-bold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                    >
                      <Mail className="w-4 h-4" />
                      <span>
                        {verifying
                          ? 'सत्यापन ईमेल भेजा जा रहा है...'
                          : 'सत्यापन ईमेल भेजें (Send Verification Email)'}
                      </span>
                    </button>
                    {onRefreshAuth && (
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => void onRefreshAuth()}
                        className="w-full py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-[#0D1B3E] dark:text-white text-[13px] font-bold inline-flex items-center justify-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                      >
                        <RefreshCw className="w-4 h-4" />
                        <span>सत्यापन दोबारा जांचें (Refresh Status)</span>
                      </button>
                    )}
                  </>
                )}

                {!isSuperAdminUnverified && (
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
                        : 'दूसरे खाते से लॉगिन करें'}
                    </span>
                  </button>
                )}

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
              <p className="text-[13px] text-slate-600 dark:text-slate-300 text-center leading-relaxed">
                किसी भी ब्राउज़र या नए टैब से सुरक्षित एडमिन प्रवेश के लिए अपने अधिकृत{' '}
                <strong>ईमेल व पासवर्ड</strong> या <strong>Google खाते</strong> से लॉगिन करें।
              </p>

              {/* Login Method Switcher */}
              <div
                role="tablist"
                aria-label="Admin Login Method"
                className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={loginMethod === 'password'}
                  onClick={() => {
                    setLoginMethod('password');
                    setErrorMsg(null);
                    setErrorCode(null);
                    setInfoMsg(null);
                  }}
                  className={`py-2 px-3 rounded-lg text-[12.5px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                    loginMethod === 'password'
                      ? 'bg-[#0D1B3E] text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-[#0D1B3E] dark:hover:text-white'
                  }`}
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>ईमेल व पासवर्ड</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={loginMethod === 'google'}
                  onClick={() => {
                    setLoginMethod('google');
                    setErrorMsg(null);
                    setErrorCode(null);
                    setInfoMsg(null);
                  }}
                  className={`py-2 px-3 rounded-lg text-[12.5px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                    loginMethod === 'google'
                      ? 'bg-[#0D1B3E] text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-[#0D1B3E] dark:hover:text-white'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Google खाता</span>
                </button>
              </div>

              {infoMsg && (
                <div
                  role="status"
                  className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[12.5px] text-emerald-800 dark:text-emerald-200 flex items-start gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{infoMsg}</span>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-[12.5px] text-[#D90429] dark:text-red-300 space-y-2"
                >
                  <p>{errorMsg}</p>
                  {errorCode === 'auth/unauthorized-domain' && (
                    <div className="pt-1 border-t border-red-200 dark:border-red-800/60 flex flex-wrap items-center gap-2 text-[12px]">
                      <a
                        href={FIREBASE_AUTH_SETTINGS_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-bold underline text-[#0D1B3E] dark:text-amber-300"
                      >
                        <span>Firebase Authorized Domains खोलें</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      <span className="text-slate-500">या</span>
                      <button
                        type="button"
                        onClick={() => {
                          setLoginMethod('password');
                          setErrorMsg(null);
                          setErrorCode(null);
                        }}
                        className="font-bold underline text-[#0D1B3E] dark:text-white"
                      >
                        ईमेल व पासवर्ड से लॉगिन करें
                      </button>
                    </div>
                  )}
                  {errorCode === 'auth/operation-not-allowed' && (
                    <div className="pt-1 border-t border-red-200 dark:border-red-800/60 text-[12px]">
                      <a
                        href={FIREBASE_AUTH_PROVIDERS_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-bold underline text-[#0D1B3E] dark:text-amber-300"
                      >
                        <span>Firebase Console में Email/Password Enable करें</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                </div>
              )}

              {loginMethod === 'password' ? (
                <form onSubmit={handlePasswordSubmit} className="space-y-3.5" noValidate>
                  <div>
                    <label
                      htmlFor="mmn-admin-email"
                      className="block text-[12.5px] font-bold text-[#0D1B3E] dark:text-slate-200 mb-1"
                    >
                      पंजीकृत एडमिन ईमेल (Registered Admin Email)
                    </label>
                    <input
                      id="mmn-admin-email"
                      type="email"
                      autoComplete="username"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@example.com"
                      className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0F172A] text-[14px] text-[#0D1B3E] dark:text-white focus:outline-none focus:border-[#D90429]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label
                        htmlFor="mmn-admin-password"
                        className="block text-[12.5px] font-bold text-[#0D1B3E] dark:text-slate-200"
                      >
                        पासवर्ड (Password)
                      </label>
                      {onPasswordReset && (
                        <button
                          type="button"
                          disabled={resetting || signingIn}
                          onClick={() => void handlePasswordReset()}
                          className="text-[11.5px] font-bold text-[#D90429] hover:underline disabled:opacity-50"
                        >
                          {resetting
                            ? 'लिंक भेजा जा रहा है...'
                            : 'पासवर्ड भूल गए / नया सेट करें?'}
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        id="mmn-admin-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="अपना एडमिन पासवर्ड दर्ज करें"
                        className="w-full min-h-[44px] pl-3.5 pr-11 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0F172A] text-[14px] text-[#0D1B3E] dark:text-white focus:outline-none focus:border-[#D90429]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'पासवर्ड छिपाएं' : 'पासवर्ड दिखाएं'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-[#0D1B3E] dark:text-slate-400 dark:hover:text-white"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={signingIn || !onEmailPasswordLogin}
                    className="w-full py-3 rounded-xl bg-[#D90429] hover:bg-[#B80322] text-white font-extrabold text-[15px] shadow-sm transition-colors disabled:opacity-60"
                  >
                    {signingIn
                      ? 'सत्यापन हो रहा है...'
                      : 'ईमेल व पासवर्ड से Admin Login करें'}
                  </button>

                  <p className="text-[11.5px] text-slate-500 dark:text-slate-400 leading-relaxed text-center">
                    पहली बार पासवर्ड सेट करने के लिए ऊपर <strong>&ldquo;पासवर्ड भूल गए / नया सेट करें?&rdquo;</strong> दबाएं या Admin Panel के <strong>Security Lock</strong> टैब से पासवर्ड लिंक करें।
                  </p>
                </form>
              ) : (
                <div className="space-y-3">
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
                      className="w-full py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-[12.5px] font-bold text-[#0D1B3E] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-60"
                    >
                      पॉपअप ब्लॉक है? रीडायरेक्ट साइन-इन का उपयोग करें
                    </button>
                  )}
                </div>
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
