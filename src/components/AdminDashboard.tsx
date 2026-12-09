import React, { useMemo, useState } from 'react';
import {
  Copy,
  Eye,
  FlaskConical,
  Link2,
  LogOut,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  Campaign,
  CampaignFormDraft,
  createDefaultDraft,
} from '../types/campaign';
import {
  CampaignEditorModal,
  campaignToDraft,
} from './CampaignEditorModal';

interface AdminDashboardProps {
  user: User;
  campaigns: Campaign[];
  loading: boolean;
  onSignOut: () => void;
  onSaveCampaign: (draft: CampaignFormDraft, isEditingExisting: boolean) => Promise<void>;
  onSeedSample20036233: () => Promise<void>;
  onDeleteCampaign: (campaignId: string) => Promise<void>;
  onPreviewCampaign: (campaign: Campaign) => void;
  onNotify: (message: string) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  user,
  campaigns,
  loading,
  onSignOut,
  onSaveCampaign,
  onSeedSample20036233,
  onDeleteCampaign,
  onPreviewCampaign,
  onNotify,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [editorState, setEditorState] = useState<{
    open: boolean;
    isEditingExisting: boolean;
    draft: CampaignFormDraft;
  }>({
    open: false,
    isEditingExisting: false,
    draft: createDefaultDraft(),
  });
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [seedingSample, setSeedingSample] = useState(false);

  const sortedCampaigns = useMemo(
    () =>
      [...campaigns].sort((a, b) => {
        const aTime =
          typeof (a.updatedAt as { toMillis?: () => number })?.toMillis === 'function'
            ? (a.updatedAt as { toMillis: () => number }).toMillis()
            : 0;
        const bTime =
          typeof (b.updatedAt as { toMillis?: () => number })?.toMillis === 'function'
            ? (b.updatedAt as { toMillis: () => number }).toMillis()
            : 0;
        return bTime - aTime;
      }),
    [campaigns]
  );

  const filteredCampaigns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sortedCampaigns;
    return sortedCampaigns.filter(
      (c) =>
        (c.campaignName || '').toLowerCase().includes(q) ||
        (c.id || '').toLowerCase().includes(q) ||
        (c.ctaLabel || '').toLowerCase().includes(q)
    );
  }, [sortedCampaigns, searchQuery]);

  const totals = useMemo(() => {
    let views = 0;
    let clicks = 0;
    let fbclidHits = 0;
    for (const c of campaigns) {
      views += c.views || 0;
      clicks += c.clicks || 0;
      fbclidHits += c.fbclidHits || 0;
    }
    const ctr = views > 0 ? ((clicks / views) * 100).toFixed(1) : '0.0';
    return { views, clicks, fbclidHits, ctr };
  }, [campaigns]);

  const buildShareUrl = (slug: string, withTestFbclid = false) => {
    const base = `${window.location.origin}${window.location.pathname}?c=${encodeURIComponent(
      slug
    )}`;
    return withTestFbclid ? `${base}&fbclid=IwAR2_test_click_${Date.now()}` : base;
  };

  const copyToClipboard = async (text: string, toastMessage: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(toastMessage);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      onNotify(toastMessage);
    }
  };

  const handleOpenCreate = () => {
    setEditorState({
      open: true,
      isEditingExisting: false,
      draft: createDefaultDraft(),
    });
  };

  const handleOpenEdit = (campaign: Campaign) => {
    setEditorState({
      open: true,
      isEditingExisting: true,
      draft: campaignToDraft(campaign),
    });
  };

  const handleSeedSample = async () => {
    setSeedingSample(true);
    try {
      await onSeedSample20036233();
    } finally {
      setSeedingSample(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDeleteId) return;
    const id = pendingDeleteId;
    setPendingDeleteId(null);
    await onDeleteCampaign(id);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* 3-Zone Top Header Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <div className="w-8 h-8 rounded-lg bg-[#1D5CE6] text-white flex items-center justify-center">
              <Link2 className="w-4 h-4" />
            </div>
            <span className="font-bold text-slate-900 text-base tracking-tight">
              LiveSupport Studio
            </span>
          </div>

          <div className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={handleSeedSample}
              disabled={seedingSample}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              {seedingSample ? 'Creating 20036233...' : 'Create Sample Link (20036233)'}
            </button>
            <span className="text-slate-300" aria-hidden="true">
              /
            </span>
            <span className="text-xs text-slate-500 truncate max-w-[220px]">
              {user.email || 'Signed in'}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleOpenCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1D5CE6] hover:bg-[#1749B8] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Create New Link</span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              title="Sign out"
              aria-label="Sign out"
              className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* 4-Column KPI Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="text-xs font-semibold text-slate-500 mb-1.5">
              Generated Links
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-mono tabular-nums">
              {campaigns.length}
            </div>
            <div className="text-xs text-slate-400 mt-1">Active support routes</div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="text-xs font-semibold text-slate-500 mb-1.5">
              Views (PageView)
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-mono tabular-nums">
              {totals.views.toLocaleString()}
            </div>
            <div className="text-xs text-slate-400 mt-1">Total landing page visits</div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="text-xs font-semibold text-slate-500 mb-1.5">
              Button Clicks
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-emerald-700 font-mono tabular-nums">
              {totals.clicks.toLocaleString()}
            </div>
            <div className="text-xs text-slate-400 mt-1">
              Avg CTR {totals.ctr}%
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="text-xs font-semibold text-slate-500 mb-1.5">
              fbclid Hits
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-[#1D5CE6] font-mono tabular-nums">
              {totals.fbclidHits.toLocaleString()}
            </div>
            <div className="text-xs text-slate-400 mt-1">Meta Ads click IDs captured</div>
          </div>
        </section>

        {/* Links Table / Directory */}
        <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Generated Support Links
              </h2>
              <p className="text-xs text-slate-500">
                Real-time Firestore conversion metrics and shareable campaign URLs.
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleSeedSample}
                disabled={seedingSample}
                className="md:hidden px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Sample 20036233
              </button>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search campaign or ID..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>

          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((row) => (
                <div
                  key={row}
                  className="h-16 rounded-xl bg-slate-100 animate-pulse"
                />
              ))}
            </div>
          ) : campaigns.length === 0 ? (
            <div className="p-12 text-center max-w-md mx-auto space-y-4">
              <div className="w-12 h-12 rounded-xl bg-blue-50 text-[#1D5CE6] flex items-center justify-center mx-auto">
                <Sparkles className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  No support links yet
                </h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Create your first LiveChat support link with customizable auto-replies, CTA presets, and Meta Pixel conversion tracking.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleOpenCreate}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#1D5CE6] hover:bg-[#1749B8] text-white text-xs font-semibold cursor-pointer"
                >
                  Create First Link
                </button>
                <button
                  type="button"
                  onClick={handleSeedSample}
                  disabled={seedingSample}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  Create Sample Link (20036233)
                </button>
              </div>
            </div>
          ) : filteredCampaigns.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No links match &ldquo;{searchQuery}&rdquo;.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredCampaigns.map((c) => {
                const shareUrl = buildShareUrl(c.id, false);
                const testFbclidUrl = buildShareUrl(c.id, true);
                const views = c.views || 0;
                const clicks = c.clicks || 0;
                const fbclidHits = c.fbclidHits || 0;
                const ctr = views > 0 ? `${((clicks / views) * 100).toFixed(1)}%` : '0.0%';
                const pixelEvent =
                  c.pixelEvent === 'Custom'
                    ? c.customPixelEvent || 'Custom'
                    : c.pixelEvent || 'Lead';

                return (
                  <div
                    key={c.id}
                    className="p-5 hover:bg-slate-50/70 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-2 min-w-0 flex-1">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: c.brandColor || '#1D5CE6' }}
                        />
                        <h3 className="font-bold text-slate-900 text-sm truncate">
                          {c.campaignName || 'Untitled Campaign'}
                        </h3>
                      </div>

                      {/* Clean unboxed metadata with typographic separators */}
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono text-slate-700">?c={c.id}</span>
                        <span aria-hidden="true">·</span>
                        <span>CTA: {c.ctaLabel || 'Start the chat'}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {c.pixelId
                            ? `Meta Pixel: ${pixelEvent} (${c.pixelId})`
                            : 'No Meta Pixel'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 max-w-2xl">
                        <div className="flex-1 min-w-[220px] flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
                          <span className="text-xs font-mono text-slate-700 truncate flex-1">
                            {shareUrl}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              void copyToClipboard(shareUrl, 'Support link copied!')
                            }
                            className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 text-[#1D5CE6] border border-slate-200 text-xs font-semibold shrink-0 cursor-pointer inline-flex items-center gap-1"
                          >
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void copyToClipboard(
                              testFbclidUrl,
                              'Test link with sample fbclid copied!'
                            )
                          }
                          title="Copy link with a sample fbclid parameter for testing"
                          className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold shrink-0 cursor-pointer inline-flex items-center gap-1"
                        >
                          <FlaskConical className="w-3.5 h-3.5" />
                          <span>Copy w/ fbclid</span>
                        </button>
                      </div>
                    </div>

                    {/* Real-time Analytics & Actions */}
                    <div className="flex flex-wrap items-center justify-between lg:justify-end gap-5 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                      <div className="grid grid-cols-4 gap-4 text-right font-mono tabular-nums">
                        <div>
                          <div className="text-sm font-bold text-slate-900">
                            {views.toLocaleString()}
                          </div>
                          <div className="text-[11px] font-sans text-slate-500">Views</div>
                        </div>
                        <div>
                          <div className="text-sm font-bold text-emerald-700">
                            {clicks.toLocaleString()}
                          </div>
                          <div className="text-[11px] font-sans text-slate-500">Clicks</div>
                        </div>
                        <div>
                          <div className="text-sm font-bold text-[#1D5CE6]">
                            {fbclidHits.toLocaleString()}
                          </div>
                          <div className="text-[11px] font-sans text-slate-500">fbclid</div>
                        </div>
                        <div>
                          <div className="text-sm font-bold text-slate-800">{ctr}</div>
                          <div className="text-[11px] font-sans text-slate-500">CTR</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onPreviewCampaign(c)}
                          className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Preview</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(c)}
                          className="px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#1D5CE6] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(c.id)}
                          aria-label={`Delete ${c.campaignName}`}
                          className="p-2 rounded-xl hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Campaign Builder Modal */}
      {editorState.open && (
        <CampaignEditorModal
          initialDraft={editorState.draft}
          isEditingExisting={editorState.isEditingExisting}
          onClose={() => setEditorState((prev) => ({ ...prev, open: false }))}
          onSave={async (draft, isEditingExisting) => {
            await onSaveCampaign(draft, isEditingExisting);
            setEditorState((prev) => ({ ...prev, open: false }));
          }}
          onCopy={(text, msg) => void copyToClipboard(text, msg)}
        />
      )}

      {/* Custom Delete Confirmation Modal */}
      {pendingDeleteId && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Delete Support Link?</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Visitors opening <span className="font-mono">?c={pendingDeleteId}</span> will no longer see this landing page. This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingDeleteId(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
              >
                Delete Link
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
