import { useCallback, useEffect, useState } from 'react';
import { trackPwaInstallClick } from '../services/analyticsService';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt: () => Promise<void>;
}

declare global {
  interface Window {
    __mmnDeferredInstallPrompt?: BeforeInstallPromptEvent | null;
  }
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const mediaStandalone = window.matchMedia?.('(display-mode: standalone)').matches;
  const navStandalone = Boolean(
    (window.navigator as Navigator & { standalone?: boolean }).standalone
  );
  return Boolean(mediaStandalone || navStandalone);
}

function detectIOS(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  const isAppleTouch =
    /iPad|iPhone|iPod/.test(ua) ||
    (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
  return isAppleTouch;
}

export interface UsePWAInstallResult {
  isStandalone: boolean;
  isIOS: boolean;
  canPromptNatively: boolean;
  installing: boolean;
  justInstalled: boolean;
  showGuideModal: boolean;
  openGuideModal: () => void;
  closeGuideModal: () => void;
  triggerInstall: () => Promise<void>;
}

export function usePWAInstall(): UsePWAInstallResult {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    () => (typeof window !== 'undefined' ? window.__mmnDeferredInstallPrompt ?? null : null)
  );
  const [isStandalone, setIsStandalone] = useState<boolean>(detectStandalone);
  const [isIOS] = useState<boolean>(detectIOS);
  const [installing, setInstalling] = useState<boolean>(false);
  const [justInstalled, setJustInstalled] = useState<boolean>(false);
  const [showGuideModal, setShowGuideModal] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      const promptEvent = event as BeforeInstallPromptEvent;
      window.__mmnDeferredInstallPrompt = promptEvent;
      setDeferredPrompt(promptEvent);
    };

    const handleAppInstalled = () => {
      window.__mmnDeferredInstallPrompt = null;
      setDeferredPrompt(null);
      setIsStandalone(true);
      setJustInstalled(true);
      setShowGuideModal(false);
      window.setTimeout(() => setJustInstalled(false), 6000);
    };

    const mediaQuery = window.matchMedia?.('(display-mode: standalone)');
    const handleDisplayModeChange = (ev: MediaQueryListEvent) => {
      setIsStandalone(ev.matches);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    mediaQuery?.addEventListener?.('change', handleDisplayModeChange);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      mediaQuery?.removeEventListener?.('change', handleDisplayModeChange);
    };
  }, []);

  const triggerInstall = useCallback(async () => {
    trackPwaInstallClick(isIOS ? 'ios_guide' : deferredPrompt ? 'native_prompt' : 'browser_guide');

    if (deferredPrompt) {
      setInstalling(true);
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          window.__mmnDeferredInstallPrompt = null;
          setDeferredPrompt(null);
        }
      } catch {
        setShowGuideModal(true);
      } finally {
        setInstalling(false);
      }
      return;
    }

    setShowGuideModal(true);
  }, [deferredPrompt, isIOS]);

  return {
    isStandalone,
    isIOS,
    canPromptNatively: Boolean(deferredPrompt),
    installing,
    justInstalled,
    showGuideModal,
    openGuideModal: () => setShowGuideModal(true),
    closeGuideModal: () => setShowGuideModal(false),
    triggerInstall,
  };
}
