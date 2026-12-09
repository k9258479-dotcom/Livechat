import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Dices,
  FlaskConical,
  Headset,
  Link2,
  MessageSquare,
  PlusCircle,
  SlidersHorizontal,
  Target,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  Campaign,
  CampaignFormDraft,
  CTA_PRESETS,
  CURRENCY_OPTIONS,
  generate8DigitSlug,
  PIXEL_EVENT_OPTIONS,
  PixelEventName,
  sanitizeSlug,
} from '../types/campaign';
import {
  buildAttributedRedirectUrl,
  buildMetaPixelEventPayload,
  formatFbcCookieValue,
  getCookie,
} from '../utils/attribution';

interface CampaignEditorModalProps {
  initialDraft: CampaignFormDraft;
  isEditingExisting: boolean;
  onClose: () => void;
  onSave: (draft: CampaignFormDraft, isEditingExisting: boolean) => Promise<void>;
  onCopy: (text: string, label: string) => void;
}

export const CampaignEditorModal: React.FC<CampaignEditorModalProps> = ({
  initialDraft,
  isEditingExisting,
  onClose,
  onSave,
  onCopy,
}) => {
  const [draft, setDraft] = useState<CampaignFormDraft>(initialDraft);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Interactive fbclid Button Simulator state
  const [simFbclid, setSimFbclid] = useState(
    'IwAR2x9K_sample_meta_click_id_98765'
  );
  const [simTimestamp, setSimTimestamp] = useState(() => Date.now());
  const [simLastRun, setSimLastRun] = useState<string | null>(null);

  const shareUrl = useMemo(() => {
    const clean = (draft.slug || '20036233').trim();
    return `${window.location.origin}${window.location.pathname}?c=${encodeURIComponent(clean)}`;
  }, [draft.slug]);

  const simulatedFbc = useMemo(
    () => (simFbclid.trim() ? formatFbcCookieValue(simFbclid.trim(), simTimestamp) : ''),
    [simFbclid, simTimestamp]
  );

  const simulatedFbp = useMemo(() => getCookie('_fbp') || 'fb.1.1733690000.1092837465', []);

  const simulatedRedirectUrl = useMemo(() => {
    const incomingParams = new URLSearchParams();
    if (simFbclid.trim()) incomingParams.set('fbclid', simFbclid.trim());
    return buildAttributedRedirectUrl(
      draft,
      { fbclid: simFbclid.trim(), fbc: simulatedFbc },
      `?${incomingParams.toString()}`
    );
  }, [draft, simFbclid, simulatedFbc]);

  const simulatedPixelPayload = useMemo(
    () =>
      buildMetaPixelEventPayload(
        draft,
        {
          fbclid: simFbclid.trim(),
          fbc: simulatedFbc,
          fbp: simulatedFbp,
          capturedFromUrl: Boolean(simFbclid.trim()),
        },
        simulatedRedirectUrl
      ),
    [draft, simFbclid, simulatedFbc, simulatedFbp, simulatedRedirectUrl]
  );

  const updateField = <K extends keyof CampaignFormDraft>(
    key: K,
    value: CampaignFormDraft[K]
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleBubbleTextChange = (idx: number, text: string) => {
    setDraft((prev) => ({
      ...prev,
      bubbles: prev.bubbles.map((b, i) => (i === idx ? { ...b, text } : b)),
    }));
  };

  const handleBubbleLinkToggle = (idx: number, includeLink: boolean) => {
    setDraft((prev) => ({
      ...prev,
      bubbles: prev.bubbles.map((b, i) => (i === idx ? { ...b, includeLink } : b)),
    }));
  };

  const handleAddBubble = () => {
    if (draft.bubbles.length >= 10) return;
    setDraft((prev) => ({
      ...prev,
      bubbles: [
        ...prev.bubbles,
        { text: 'Tap the button below to continue!', includeLink: false },
      ],
    }));
  };

  const handleRemoveBubble = (idx: number) => {
    if (draft.bubbles.length <= 1) return;
    setDraft((prev) => ({
      ...prev,
      bubbles: prev.bubbles.filter((_, i) => i !== idx),
    }));
  };

  const runSimulation = () => {
    const ts = Date.now();
    setSimTimestamp(ts);
    const fbcVal = simFbclid.trim() ? formatFbcCookieValue(simFbclid.trim(), ts) : '(none)';
    const pixelTarget = draft.pixelId.trim() || '(no Pixel ID set)';
    const lines = [
      `1. Captured fbclid: ${simFbclid.trim() || '(none)'}`,
      `2. Formatted 90-day _fbc cookie: ${fbcVal}`,
      `3. Meta Pixel Init: fbq('init', '${pixelTarget}')`,
      `4. Button Event (${draft.pixelDelay}ms dispatch delay):`,
      `   fbq('${simulatedPixelPayload.method}', '${simulatedPixelPayload.eventName}', ${JSON.stringify(
        simulatedPixelPayload.params,
        null,
        2
      )})`,
      `5. Final Redirect URL: ${simulatedRedirectUrl}`,
    ];
    setSimLastRun(lines.join('\n'));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!draft.slug.trim()) {
      setErrorMsg('Please enter a valid Link Slug / ID.');
      return;
    }
    if (draft.pixelId.trim() && !/^\d{10,20}$/.test(draft.pixelId.trim())) {
      setErrorMsg('Meta Pixel ID must be 10–20 digits (or leave blank).');
      return;
    }
    setSaving(true);
    try {
      await onSave(draft, isEditingExisting);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save link.');
    } finally {
      setSaving(false);
    }
  };

  const previewColor = /^#[0-9a-fA-F]{6}$/.test(draft.brandColor)
    ? draft.brandColor
    : '#1D5CE6';

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-0 sm:p-4 lg:p-6">
      <form
        onSubmit={handleSubmit}
        className="bg-white w-full h-full sm:h-[92vh] max-w-6xl sm:rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
      >
        {/* Modal Header */}
        <div className="px-5 sm:px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between shrink-0 gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#1D5CE6] text-white flex items-center justify-center shrink-0">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 truncate">
                {isEditingExisting ? 'Edit Support Link' : 'Create New Support Link'}
              </h2>
              <p className="text-xs text-slate-500 truncate">
                Configure auto-replies, CTA button, UTMs, Meta Pixel, and fbclid attribution
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-[#1D5CE6] hover:bg-[#1749B8] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save & Generate Link'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close editor"
              className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="px-6 py-2.5 bg-rose-50 border-b border-rose-200 text-xs font-medium text-rose-700">
            {errorMsg}
          </div>
        )}

        {/* Modal Body: Left Configuration + Right Live Preview & fbclid Simulator */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Left Form */}
          <div className="lg:col-span-7 overflow-y-auto p-5 sm:p-6 space-y-7 border-r border-slate-200">
            {/* 1. Link ID & Campaign Name */}
            <section className="space-y-3.5 pb-6 border-b border-slate-200">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Link2 className="w-4 h-4 text-[#1D5CE6]" />
                  <span>01. Link ID &amp; Campaign Identity</span>
                </h3>
                <span className="text-xs font-medium text-slate-500">
                  {isEditingExisting ? 'Editing existing link' : 'New link'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Campaign Name (Internal)
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={draft.campaignName}
                    onChange={(e) => updateField('campaignName', e.target.value)}
                    placeholder="e.g. FB Ads Promo 399"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Link Slug / 8-Digit ID
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      required
                      disabled={isEditingExisting}
                      maxLength={64}
                      value={draft.slug}
                      onChange={(e) => updateField('slug', sanitizeSlug(e.target.value))}
                      placeholder="20036233"
                      className="w-full px-3.5 py-2 text-sm bg-white disabled:bg-slate-100 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                    />
                    {!isEditingExisting && (
                      <button
                        type="button"
                        onClick={() => updateField('slug', generate8DigitSlug())}
                        title="Generate random 8-digit ID"
                        className="px-3 py-2 rounded-xl bg-slate-100 border border-slate-300 hover:bg-slate-200 text-slate-700 text-xs font-semibold shrink-0 cursor-pointer"
                      >
                        <Dices className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-semibold text-slate-500">
                    Shareable Support URL
                  </div>
                  <div className="text-xs font-mono text-[#1D5CE6] truncate">{shareUrl}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onCopy(shareUrl, 'Generated link copied!')}
                  className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-800 text-xs font-semibold shrink-0 cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </button>
              </div>
            </section>

            {/* 2. CTA Button, Redirect URL & Meta Pixel */}
            <section className="space-y-4 pb-6 border-b border-slate-200">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Target className="w-4 h-4 text-[#1D5CE6]" />
                  <span>02. CTA Button, Redirect URL &amp; Meta Pixel</span>
                </h3>
                <span className="text-xs text-slate-500">Bound to CTA click</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  One-Click Button Presets
                </label>
                <div className="flex flex-wrap gap-2">
                  {CTA_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => updateField('ctaLabel', preset)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                        draft.ctaLabel === preset
                          ? 'bg-[#1D5CE6] text-white border-[#1D5CE6]'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    CTA Button Label
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={draft.ctaLabel}
                    onChange={(e) => updateField('ctaLabel', e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Brand Color
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={previewColor}
                      onChange={(e) => updateField('brandColor', e.target.value.toUpperCase())}
                      className="h-9 w-12 rounded-lg border border-slate-300 cursor-pointer p-0.5 bg-white"
                    />
                    <span className="text-xs font-mono text-slate-600 tabular-nums">
                      {previewColor.toUpperCase()}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  CTA Button Destination Link (Button only — auto-appends fbclid, fbc &amp; UTMs)
                </label>
                <input
                  type="text"
                  maxLength={500}
                  value={draft.redirectUrl === '#' ? '' : draft.redirectUrl}
                  onChange={(e) => updateField('redirectUrl', e.target.value)}
                  placeholder="https://your-destination-offer.com/register"
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Attached directly to the CTA button. Bare domains automatically get https:// on save.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Meta Pixel ID (10–20 digits)
                  </label>
                  <input
                    type="text"
                    maxLength={32}
                    value={draft.pixelId}
                    onChange={(e) =>
                      updateField('pixelId', e.target.value.replace(/\D/g, '').slice(0, 20))
                    }
                    placeholder="e.g. 123456789012345"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    CTA Conversion Event
                  </label>
                  <select
                    value={draft.pixelEvent}
                    onChange={(e) =>
                      updateField('pixelEvent', e.target.value as PixelEventName)
                    }
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {PIXEL_EVENT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {draft.pixelEvent === 'Custom' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Custom Meta Event Name
                  </label>
                  <input
                    type="text"
                    maxLength={64}
                    value={draft.customPixelEvent}
                    onChange={(e) => updateField('customPixelEvent', e.target.value)}
                    placeholder="e.g. AppInstallClick"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                </div>
              )}

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Value (Optional)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={draft.pixelValue}
                    onChange={(e) => updateField('pixelValue', e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Currency
                  </label>
                  <select
                    value={draft.pixelCurrency}
                    onChange={(e) => updateField('pixelCurrency', e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                  >
                    {CURRENCY_OPTIONS.map((cur) => (
                      <option key={cur} value={cur}>
                        {cur}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Dispatch Delay (ms)
                  </label>
                  <input
                    type="number"
                    min={100}
                    max={2000}
                    step={50}
                    value={draft.pixelDelay}
                    onChange={(e) =>
                      updateField('pixelDelay', Number(e.target.value) || 350)
                    }
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono tabular-nums"
                  />
                </div>
              </div>

              {/* UTM Attribution Parameters */}
              <div className="pt-2">
                <div className="text-xs font-semibold text-slate-700 mb-2">
                  Default UTM Parameters (Appended to Redirect URL if not in incoming ad link)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    maxLength={80}
                    value={draft.utmSource}
                    onChange={(e) => updateField('utmSource', e.target.value)}
                    placeholder="utm_source (e.g. facebook)"
                    className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <input
                    type="text"
                    maxLength={80}
                    value={draft.utmMedium}
                    onChange={(e) => updateField('utmMedium', e.target.value)}
                    placeholder="utm_medium (e.g. paid_social)"
                    className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <input
                    type="text"
                    maxLength={80}
                    value={draft.utmCampaign}
                    onChange={(e) => updateField('utmCampaign', e.target.value)}
                    placeholder="utm_campaign"
                    className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <input
                    type="text"
                    maxLength={80}
                    value={draft.utmContent}
                    onChange={(e) => updateField('utmContent', e.target.value)}
                    placeholder="utm_content"
                    className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <input
                    type="text"
                    maxLength={80}
                    value={draft.utmTerm}
                    onChange={(e) => updateField('utmTerm', e.target.value)}
                    placeholder="utm_term"
                    className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            </section>

            {/* 3. Agent & Auto-Reply Chat Bubbles */}
            <section className="space-y-3.5 pb-6 border-b border-slate-200">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  03. Agent &amp; Auto-Reply Chat Bubbles
                </h3>
                <button
                  type="button"
                  onClick={handleAddBubble}
                  disabled={draft.bubbles.length >= 10}
                  className="text-xs font-semibold text-[#1D5CE6] hover:underline disabled:opacity-40 flex items-center gap-1 cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Add Bubble</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Agent Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={draft.agentName}
                    onChange={(e) => updateField('agentName', e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Agent Title
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={draft.agentTitle}
                    onChange={(e) => updateField('agentTitle', e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                {draft.bubbles.map((b, idx) => (
                  <div
                    key={idx}
                    className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-600">
                        Auto-Reply Bubble {idx + 1}
                      </span>
                      {draft.bubbles.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveBubble(idx)}
                          className="text-rose-600 hover:text-rose-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>
                    <textarea
                      rows={2}
                      required
                      maxLength={500}
                      value={b.text}
                      onChange={(e) => handleBubbleTextChange(idx, e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <label className="inline-flex items-center gap-2 text-xs text-slate-500 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={b.includeLink}
                        onChange={(e) => handleBubbleLinkToggle(idx, e.target.checked)}
                        className="accent-blue-600 rounded"
                      />
                      <span>Optional: Also include clickable CTA link inside this bubble (off by default)</span>
                    </label>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  System Status Notice (Optional)
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={draft.systemNotice}
                  onChange={(e) => updateField('systemNotice', e.target.value)}
                  placeholder="e.g. Chat ended automatically due to your inactivity. Feel free to start it again."
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </section>

            {/* 4. Left Landing Page Copy & Welcome Card */}
            <section className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                04. Landing Page Copy &amp; Welcome Card
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Brand Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={draft.brandName}
                    onChange={(e) => updateField('brandName', e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Eyebrow Label
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={draft.eyebrow}
                    onChange={(e) => updateField('eyebrow', e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Main Headline
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={draft.headline}
                  onChange={(e) => updateField('headline', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Supporting Description
                </label>
                <textarea
                  rows={2}
                  maxLength={600}
                  value={draft.subtext}
                  onChange={(e) => updateField('subtext', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Bottom Welcome Card Message (Above CTA Button)
                </label>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={draft.welcomeCardText}
                  onChange={(e) => updateField('welcomeCardText', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </section>
          </div>

          {/* Right Live Preview & Interactive fbclid Button Simulator */}
          <div className="hidden lg:flex lg:col-span-5 livechat-gradient flex-col items-center justify-between p-5 overflow-y-auto gap-4">
            <div className="text-xs font-semibold text-slate-700">
              Live Widget Preview &amp; fbclid Payload Inspector
            </div>

            {/* Live Chat Widget Preview */}
            <div className="w-full max-w-[350px] bg-slate-50 rounded-[24px] shadow-[0_24px_60px_-12px_rgba(15,23,42,0.16)] border border-white/80 overflow-hidden flex flex-col justify-between min-h-[390px]">
              <div className="p-3.5 pb-1">
                <div className="mx-auto w-fit max-w-[240px] bg-white rounded-2xl shadow-xs border border-slate-100 px-3.5 py-2 flex items-center gap-2.5">
                  <div className="relative shrink-0">
                    <div
                      className="w-8 h-8 rounded-full text-white flex items-center justify-center"
                      style={{ backgroundColor: previewColor }}
                    >
                      <Headset className="w-4 h-4" />
                    </div>
                    <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">
                      {draft.agentName || 'Agent Kim'}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {draft.agentTitle || 'Product Expert'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex-1 px-3.5 py-2.5 space-y-2 overflow-y-auto flex flex-col max-h-[190px]">
                {draft.bubbles.map((b, i) => (
                  <div key={i} className="flex items-end gap-2">
                    <div
                      className="w-5 h-5 rounded-full flex items-center justify-center text-white shrink-0 mb-1"
                      style={{ backgroundColor: previewColor }}
                    >
                      <MessageSquare className="w-2.5 h-2.5" />
                    </div>
                    <div className="bg-white border border-slate-200/80 rounded-2xl rounded-bl-sm px-3 py-2 text-xs text-slate-800 leading-relaxed max-w-[85%]">
                      <span>{b.text}</span>
                      {b.includeLink && draft.redirectUrl && (
                        <span
                          className="block mt-1 font-semibold underline break-all"
                          style={{ color: previewColor }}
                        >
                          {draft.redirectUrl}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-3.5 pt-1.5 space-y-2">
                {draft.systemNotice?.trim() && (
                  <div className="text-center text-[10px] text-slate-400 px-2 leading-snug">
                    {draft.systemNotice}
                  </div>
                )}

                <div className="bg-white rounded-2xl p-3 border border-slate-200/80">
                  {draft.welcomeCardText && (
                    <div className="flex items-start gap-2 mb-2.5">
                      <div
                        className="w-5 h-5 rounded-full text-white flex items-center justify-center shrink-0 mt-0.5"
                        style={{ backgroundColor: previewColor }}
                      >
                        <User className="w-3 h-3" />
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed font-medium">
                        {draft.welcomeCardText}
                      </p>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={runSimulation}
                    className="w-full py-2.5 px-4 rounded-xl text-white font-semibold text-xs text-center shadow-xs transition-opacity hover:opacity-95 cursor-pointer"
                    style={{ backgroundColor: previewColor }}
                  >
                    {draft.ctaLabel || 'Start the chat'}
                  </button>
                </div>
              </div>
            </div>

            {/* Interactive fbclid Button Simulator & Payload Inspector */}
            <div className="w-full max-w-[350px] bg-slate-900 text-slate-100 rounded-2xl p-3.5 border border-slate-700/80 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-emerald-400 inline-flex items-center gap-1.5">
                  <FlaskConical className="w-3.5 h-3.5" />
                  <span>fbclid Simulator &amp; Inspector</span>
                </span>
                <button
                  type="button"
                  onClick={runSimulation}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-blue-300 border border-slate-600 cursor-pointer"
                >
                  Simulate Click
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] text-slate-400">
                    Test incoming <span className="font-mono text-slate-200">fbclid</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const rand = Math.random().toString(36).slice(2, 10);
                      setSimFbclid(`IwAR2_${rand}_meta_ad`);
                      setSimTimestamp(Date.now());
                    }}
                    className="text-[11px] text-blue-300 hover:underline cursor-pointer"
                  >
                    Randomize
                  </button>
                </div>
                <input
                  type="text"
                  value={simFbclid}
                  onChange={(e) => {
                    setSimFbclid(e.target.value);
                    setSimTimestamp(Date.now());
                  }}
                  placeholder="Enter test fbclid..."
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-[11px] font-mono text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-400"
                />
              </div>

              <div className="text-[11px] font-mono text-slate-300 bg-slate-950/90 rounded-xl p-2.5 space-y-1.5 overflow-x-auto">
                <div>
                  <span className="text-slate-400">_fbc: </span>
                  <span className="text-emerald-300 break-all">
                    {simulatedFbc || '(none)'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">_fbp: </span>
                  <span className="text-sky-300 break-all">{simulatedFbp}</span>
                </div>
                <div>
                  <span className="text-slate-400">Redirect: </span>
                  <span className="text-amber-300 break-all">{simulatedRedirectUrl}</span>
                </div>
              </div>

              <pre className="text-[10px] font-mono text-slate-300 bg-slate-950/90 rounded-xl p-2.5 overflow-x-auto leading-relaxed whitespace-pre-wrap max-h-36">
                {simLastRun ||
                  `Click "Simulate Click" or the preview CTA button above to inspect the full fbq('${simulatedPixelPayload.method}', '${simulatedPixelPayload.eventName}', ...) dispatch.`}
              </pre>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
};

export function campaignToDraft(c: Campaign): CampaignFormDraft {
  return {
    slug: c.id,
    campaignName: c.campaignName || '',
    brandName: c.brandName || 'LiveChat',
    eyebrow: c.eyebrow || '',
    headline: c.headline || 'Hello!',
    subtext: c.subtext || '',
    agentName: c.agentName || 'Agent Kim',
    agentTitle: c.agentTitle || 'Product Expert',
    welcomeCardText: c.welcomeCardText || '',
    systemNotice: c.systemNotice || '',
    ctaLabel: c.ctaLabel || 'Start the chat',
    brandColor: c.brandColor || '#1D5CE6',
    redirectUrl: c.redirectUrl || '',
    pixelId: c.pixelId || '',
    pixelEvent: c.pixelEvent || 'Lead',
    customPixelEvent: c.customPixelEvent || '',
    pixelValue: c.pixelValue || '',
    pixelCurrency: c.pixelCurrency || 'PHP',
    pixelDelay: c.pixelDelay || 350,
    utmSource: c.utmSource || '',
    utmMedium: c.utmMedium || '',
    utmCampaign: c.utmCampaign || '',
    utmContent: c.utmContent || '',
    utmTerm: c.utmTerm || '',
    bubbles:
      Array.isArray(c.bubbles) && c.bubbles.length > 0
        ? c.bubbles.map((b) => ({ text: b.text, includeLink: Boolean(b.includeLink) }))
        : [{ text: 'Hello. How may I help you?', includeLink: false }],
  };
}
