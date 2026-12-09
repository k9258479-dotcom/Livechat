import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { CheckCircle2, Link2, LogIn, MessageSquare } from 'lucide-react';
import { auth, googleProvider } from './firebase';
import { Campaign, CampaignFormDraft } from './types/campaign';
import {
  createSampleCampaign20036233,
  deleteCampaign,
  getPublicCampaign,
  saveCampaign,
  subscribeUserCampaigns,
} from './services/campaignService';
import { AdminDashboard } from './components/AdminDashboard';
import { CustomerLandingView } from './components/CustomerLandingView';
import { ErrorBoundary } from './components/ErrorBoundary';

function getCampaignIdFromUrl(): string | null {
  const params = new URLSearchParams(window.location.search);
  const val = params.get('c');
  return val && val.trim().length > 0 ? val.trim() : null;
}

function AppContent() {
  const [requestedCampaignId] = useState<string | null>(() => getCampaignIdFromUrl());
  const [publicCampaign, setPublicCampaign] = useState<Campaign | null>(null);
  const [publicLoading, setPublicLoading] = useState<boolean>(
    Boolean(requestedCampaignId)
  );

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [campaignsLoading, setCampaignsLoading] = useState(true);
  const [previewCampaign, setPreviewCampaign] = useState<Campaign | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  // Mode 1: Public Customer Landing Page (?c=<campaignId>)
  useEffect(() => {
    if (!requestedCampaignId) return;
    let cancelled = false;
    setPublicLoading(true);
    getPublicCampaign(requestedCampaignId)
      .then((found) => {
        if (!cancelled) {
          setPublicCampaign(found);
          setPublicLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPublicCampaign(null);
          setPublicLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [requestedCampaignId]);

  // Mode 2: Auth subscription for Admin Dashboard
  useEffect(() => {
    if (requestedCampaignId) return;
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, [requestedCampaignId]);

  // Real-time Firestore campaigns listener gated on verified auth
  useEffect(() => {
    if (requestedCampaignId || !authReady || !user) {
      if (authReady && !user) setCampaignsLoading(false);
      return;
    }
    setCampaignsLoading(true);
    const unsubscribe = subscribeUserCampaigns(
      user.uid,
      user.email,
      (list) => {
        setCampaigns(list);
        setCampaignsLoading(false);
      },
      () => {
        setCampaignsLoading(false);
      }
    );
    return () => unsubscribe();
  }, [requestedCampaignId, authReady, user]);

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Unable to sign in with Google.';
      if (raw.includes('auth/unauthorized-domain')) {
        setAuthError(
          `Domain "${window.location.hostname}" is not authorized for Google Sign-In yet. Add it in Firebase Console → Authentication → Settings → Authorized domains.`
        );
      } else {
        setAuthError(raw);
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setCampaigns([]);
    setPreviewCampaign(null);
  };

  // Render Public Customer Mode (?c=<campaignId>)
  if (requestedCampaignId) {
    if (publicLoading) {
      return (
        <div className="min-h-screen bg-white flex flex-col items-center justify-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#1D5CE6] text-white flex items-center justify-center">
            <MessageSquare className="w-6 h-6" />
          </div>
          <p className="text-sm font-semibold text-slate-600">
            Connecting to Support Portal...
          </p>
        </div>
      );
    }

    if (!publicCampaign) {
      return (
        <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
          <div className="w-14 h-14 rounded-2xl bg-slate-200 text-slate-600 flex items-center justify-center mb-4">
            <Link2 className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">Support Link Not Found</h1>
          <p className="text-sm text-slate-500 mt-1 max-w-sm">
            The campaign link <span className="font-mono">?c={requestedCampaignId}</span> does not exist or was removed.
          </p>
          <a
            href={window.location.pathname}
            className="mt-5 px-4 py-2.5 rounded-xl bg-[#1D5CE6] hover:bg-[#1749B8] text-white text-xs font-semibold transition-colors"
          >
            Go to Link Generator Dashboard
          </a>
        </div>
      );
    }

    return (
      <>
        <CustomerLandingView
          campaign={publicCampaign}
          isPreviewMode={false}
          onNotify={showToast}
        />
        {toastMessage && <ToastBanner message={toastMessage} />}
      </>
    );
  }

  // Render Preview Mode from Admin Dashboard
  if (previewCampaign) {
    return (
      <>
        <CustomerLandingView
          campaign={previewCampaign}
          isPreviewMode={true}
          onExitPreview={() => setPreviewCampaign(null)}
          onNotify={showToast}
        />
        {toastMessage && <ToastBanner message={toastMessage} />}
      </>
    );
  }

  // Wait for auth state
  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#1D5CE6] text-white flex items-center justify-center">
          <Link2 className="w-5 h-5" />
        </div>
        <p className="text-sm font-semibold text-slate-600">Loading Studio...</p>
      </div>
    );
  }

  // Admin Sign-In Gate
  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#1D5CE6] text-white flex items-center justify-center">
              <Link2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                LiveSupport Link Studio
              </h1>
              <p className="text-xs text-slate-500">
                Support Portal Generator &amp; Meta Attribution Engine
              </p>
            </div>
          </div>

          <p className="text-sm text-slate-600 leading-relaxed">
            Sign in with your Google account to create LiveChat support links, customize auto-replies and CTA buttons, and track real-time Views, Clicks, and <span className="font-mono">fbclid</span> conversions in Firestore.
          </p>

          {authError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {authError}
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleGoogleSignIn()}
            disabled={authBusy}
            className="w-full py-3 px-4 rounded-xl bg-[#1D5CE6] hover:bg-[#1749B8] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>{authBusy ? 'Signing in...' : 'Sign in with Google'}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <AdminDashboard
        user={user}
        campaigns={campaigns}
        loading={campaignsLoading}
        onSignOut={() => void handleSignOut()}
        onSaveCampaign={async (draft: CampaignFormDraft, isEditingExisting: boolean) => {
          const savedSlug = await saveCampaign(draft, user.uid, isEditingExisting);
          const url = `${window.location.origin}${window.location.pathname}?c=${encodeURIComponent(
            savedSlug
          )}`;
          try {
            await navigator.clipboard.writeText(url);
            showToast('Link saved & URL copied to clipboard!');
          } catch {
            showToast(`Saved link ?c=${savedSlug}`);
          }
        }}
        onSeedSample20036233={async () => {
          await createSampleCampaign20036233(user.uid);
          showToast('Sample Link (20036233) is ready!');
        }}
        onDeleteCampaign={async (campaignId: string) => {
          await deleteCampaign(campaignId);
          showToast(`Deleted link ?c=${campaignId}`);
        }}
        onPreviewCampaign={(c: Campaign) => setPreviewCampaign(c)}
        onNotify={showToast}
      />
      {toastMessage && <ToastBanner message={toastMessage} />}
    </>
  );
}

function ToastBanner({ message }: { message: string }) {
  return (
    <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg border border-slate-700 flex items-center gap-2.5 text-xs font-semibold max-w-md">
      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
      <span className="truncate">{message}</span>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
