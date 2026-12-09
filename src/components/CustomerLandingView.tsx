import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Headset,
  MessageSquare,
  MoreHorizontal,
  Send,
  User,
} from 'lucide-react';
import { Campaign } from '../types/campaign';
import {
  AttributionContext,
  buildAttributedRedirectUrl,
  captureAttributionFromUrl,
  fireMetaPixelCtaEvent,
  injectAndInitMetaPixel,
} from '../utils/attribution';
import { recordPublicCtaClick, recordPublicPageView } from '../services/campaignService';

interface ChatMessageItem {
  id: string;
  sender: 'agent' | 'visitor';
  text: string;
  includeLink?: boolean;
}

interface CustomerLandingViewProps {
  campaign: Campaign;
  isPreviewMode?: boolean;
  onExitPreview?: () => void;
  onNotify?: (message: string) => void;
}

export const CustomerLandingView: React.FC<CustomerLandingViewProps> = ({
  campaign,
  isPreviewMode = false,
  onExitPreview,
  onNotify,
}) => {
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [showSystemNotice, setShowSystemNotice] = useState(false);
  const [showCtaCard, setShowCtaCard] = useState(false);
  const [quickInput, setQuickInput] = useState('');
  const [isDispatching, setIsDispatching] = useState(false);
  const [timestampLabel, setTimestampLabel] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );

  const timersRef = useRef<number[]>([]);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const trackedViewRef = useRef<string | null>(null);

  const [attribution, setAttribution] = useState<AttributionContext>(() =>
    captureAttributionFromUrl()
  );

  const brandColor = campaign.brandColor || '#1D5CE6';

  const attributedDestUrl = useMemo(
    () => buildAttributedRedirectUrl(campaign, attribution),
    [campaign, attribution]
  );

  useEffect(() => {
    document.title = `${campaign.brandName || 'LiveChat'} - Support`;
  }, [campaign.brandName]);

  // Capture fbclid -> _fbc cookie, inject Meta Pixel, and record PageView + fbclidHit once per campaign load
  useEffect(() => {
    const ctx = captureAttributionFromUrl();
    setAttribution(ctx);

    if (isPreviewMode) return;

    if (campaign.pixelId) {
      injectAndInitMetaPixel(campaign.pixelId, true);
    }

    if (trackedViewRef.current !== campaign.id) {
      trackedViewRef.current = campaign.id;
      void recordPublicPageView(campaign.id, Boolean(ctx.capturedFromUrl));
    }
  }, [campaign.id, campaign.pixelId, isPreviewMode]);

  const clearTimers = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  };

  const playAutoReplies = () => {
    clearTimers();
    setMessages([]);
    setShowSystemNotice(false);
    setShowCtaCard(false);
    setTimestampLabel(
      new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    );

    const sourceBubbles =
      Array.isArray(campaign.bubbles) && campaign.bubbles.length > 0
        ? campaign.bubbles
        : [{ text: 'Hello. How may I help you?', includeLink: false }];

    let delayAccumulator = 0;
    let lastMessageAt = 0;
    const stepDelay = 800;

    sourceBubbles.forEach((bubble, idx) => {
      const typingTimer = window.setTimeout(() => {
        setIsTyping(true);
      }, delayAccumulator);
      timersRef.current.push(typingTimer);

      delayAccumulator += stepDelay;
      lastMessageAt = delayAccumulator;

      const messageTimer = window.setTimeout(() => {
        setIsTyping(false);
        setMessages((prev) => [
          ...prev,
          {
            id: `auto-${idx}-${Date.now()}`,
            sender: 'agent',
            text: bubble.text,
            includeLink: bubble.includeLink,
          },
        ]);
        if (idx === sourceBubbles.length - 1 && campaign.systemNotice?.trim()) {
          setShowSystemNotice(true);
        }
      }, delayAccumulator);
      timersRef.current.push(messageTimer);

      delayAccumulator += 260;
    });

    const ctaRevealTimer = window.setTimeout(() => {
      setShowCtaCard(true);
    }, lastMessageAt + 1000);
    timersRef.current.push(ctaRevealTimer);
  };

  useEffect(() => {
    playAutoReplies();
    return () => clearTimers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaign.id]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping, showSystemNotice]);

  const handleCtaAction = (e: React.MouseEvent) => {
    e.preventDefault();
    if (isDispatching) return;

    const latestAttribution = captureAttributionFromUrl();
    const destUrl = buildAttributedRedirectUrl(campaign, latestAttribution);

    if (isPreviewMode) {
      const { summary } = fireMetaPixelCtaEvent(
        { ...campaign, pixelId: '' },
        latestAttribution,
        destUrl
      );
      onNotify?.(
        `Preview click: ${summary.eventName} -> ${destUrl === '#' ? 'No redirect URL' : destUrl}`
      );
      return;
    }

    setIsDispatching(true);
    void recordPublicCtaClick(campaign.id);

    const { fired } = fireMetaPixelCtaEvent(campaign, latestAttribution, destUrl);
    const delayMs = Math.min(Math.max(Number(campaign.pixelDelay) || 350, 100), 2000);

    if (!destUrl || destUrl === '#') {
      window.setTimeout(() => {
        setIsDispatching(false);
        onNotify?.('Conversion tracked.');
      }, fired ? delayMs : 120);
      return;
    }

    window.setTimeout(() => {
      window.location.href = destUrl;
    }, fired ? delayMs : 120);
  };

  const handleQuickReplySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickInput.trim();
    if (!trimmed) return;

    setQuickInput('');
    setMessages((prev) => [
      ...prev,
      { id: `vis-${Date.now()}`, sender: 'visitor', text: trimmed },
    ]);

    const t1 = window.setTimeout(() => {
      setIsTyping(true);
    }, 220);

    const t2 = window.setTimeout(() => {
      setIsTyping(false);
      setMessages((prev) => [
        ...prev,
        {
          id: `reply-${Date.now()}`,
          sender: 'agent',
          text: `Thank you! Please tap "${campaign.ctaLabel || 'Start the chat'}" below to connect directly.`,
          includeLink: false,
        },
      ]);
    }, 950);

    timersRef.current.push(t1, t2);
  };

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {isPreviewMode && (
        <div className="bg-slate-900 text-white px-4 py-2 text-xs flex items-center justify-between sticky top-0 z-40">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-semibold text-amber-300 whitespace-nowrap">
              Customer Preview
            </span>
            <span className="text-slate-300 truncate hidden sm:inline">
              Public visitors opening ?c={campaign.id} see only the clean support portal below.
            </span>
          </div>
          {onExitPreview && (
            <button
              type="button"
              onClick={onExitPreview}
              className="px-3 py-1 rounded-lg bg-white text-slate-900 font-semibold hover:bg-slate-100 transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Dashboard</span>
            </button>
          )}
        </div>
      )}

      {/* Clean Brand Header */}
      <header className="w-full bg-white border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0"
              style={{ backgroundColor: brandColor }}
            >
              <MessageSquare className="w-4 h-4" />
            </div>
            <div className="leading-tight min-w-0">
              <span className="font-bold text-slate-900 text-sm tracking-tight block truncate">
                {campaign.brandName || 'LiveChat'}
              </span>
              <span className="block text-[11px] text-slate-400 font-medium">
                Customer Support Portal
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500 font-medium whitespace-nowrap shrink-0">
            <span className="w-2 h-2 rounded-full bg-emerald-500" aria-hidden="true" />
            <span>Support Online</span>
          </div>
        </div>
      </header>

      {/* Split-Screen Customer Support Layout */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12">
        {/* Left Side: Editorial Welcome */}
        <section className="lg:col-span-6 bg-white flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-20 xl:px-24 order-2 lg:order-1">
          <div className="max-w-md mx-auto lg:mx-0 w-full">
            <div
              className="w-16 h-16 rounded-full flex items-center justify-center text-white shadow-lg mb-7"
              style={{ backgroundColor: brandColor }}
            >
              <MessageSquare className="w-8 h-8" />
            </div>

            {campaign.eyebrow && (
              <p className="text-xs font-semibold tracking-widest text-slate-500 uppercase mb-3">
                {campaign.eyebrow}
              </p>
            )}

            <h1 className="text-4xl sm:text-5xl font-extrabold text-slate-900 tracking-tight mb-5 text-balance">
              {campaign.headline || 'Hello!'}
            </h1>

            {campaign.subtext && (
              <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
                {campaign.subtext}
              </p>
            )}
          </div>
        </section>

        {/* Right Side: Soft Blue Gradient Panel + Floating Chat Card */}
        <section className="lg:col-span-6 livechat-gradient flex flex-col items-center justify-center p-4 sm:p-8 lg:p-10 order-1 lg:order-2 min-h-[600px]">
          <div className="w-full max-w-[390px] bg-slate-50 rounded-[28px] shadow-[0_24px_60px_-12px_rgba(15,23,42,0.16),0_4px_20px_-4px_rgba(15,23,42,0.06)] border border-white/80 overflow-hidden flex flex-col justify-between min-h-[560px] sm:min-h-[600px]">
            {/* Card Header + Floating Agent Profile Pill */}
            <div className="p-4 pb-2">
              <div className="flex items-center justify-between text-slate-500 mb-2">
                <button
                  type="button"
                  onClick={playAutoReplies}
                  title="Replay Chat"
                  aria-label="Replay chat sequence"
                  className="p-2 rounded-full hover:bg-slate-200/70 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={playAutoReplies}
                  title="Restart Conversation"
                  aria-label="Restart conversation"
                  className="p-2 rounded-full hover:bg-slate-200/70 transition-colors cursor-pointer"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              </div>

              <div className="mx-auto w-fit max-w-[270px] bg-white rounded-2xl shadow-[0_8px_24px_-4px_rgba(15,23,42,0.08)] border border-slate-100 px-4 py-2.5 flex items-center gap-3">
                <div className="relative shrink-0">
                  <div
                    className="w-10 h-10 rounded-full text-white flex items-center justify-center font-bold text-sm"
                    style={{ backgroundColor: brandColor }}
                  >
                    <Headset className="w-5 h-5" />
                  </div>
                  <span
                    className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white"
                    title="Online"
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 truncate">
                    {campaign.agentName || 'Agent Kim'}
                  </div>
                  <div className="text-xs text-slate-500 truncate">
                    {campaign.agentTitle || 'Product Expert'}
                  </div>
                </div>
              </div>
            </div>

            {/* Auto-Reply Chat Stream */}
            <div
              ref={scrollRef}
              className="flex-1 px-4 py-3 space-y-3 overflow-y-auto flex flex-col max-h-[290px]"
            >
              {messages.map((msg) =>
                msg.sender === 'visitor' ? (
                  <div key={msg.id} className="flex justify-end animate-msg">
                    <div
                      className="rounded-2xl rounded-br-sm px-4 py-2.5 text-[13px] text-white max-w-[82%] shadow-xs leading-relaxed"
                      style={{ backgroundColor: brandColor }}
                    >
                      {msg.text}
                    </div>
                  </div>
                ) : (
                  <div key={msg.id} className="flex items-end gap-2 animate-msg">
                    <div
                      className="w-6 h-6 rounded-full flex items-center justify-center text-white shrink-0 mb-1"
                      style={{ backgroundColor: brandColor }}
                    >
                      <MessageSquare className="w-3 h-3" />
                    </div>
                    <div className="bg-white border border-slate-200/80 rounded-2xl rounded-bl-sm px-4 py-3 shadow-2xs text-[13px] text-slate-800 leading-relaxed max-w-[85%] whitespace-pre-line">
                      <span>{msg.text}</span>
                      {msg.includeLink && attributedDestUrl && attributedDestUrl !== '#' && (
                        <a
                          href={attributedDestUrl}
                          onClick={handleCtaAction}
                          className="block mt-1.5 font-semibold underline break-all hover:opacity-80"
                          style={{ color: brandColor }}
                        >
                          {campaign.redirectUrl}
                        </a>
                      )}
                    </div>
                  </div>
                )
              )}

              {isTyping && (
                <div className="flex items-end gap-2 animate-msg">
                  <div
                    className="w-6 h-6 rounded-full flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: brandColor }}
                  >
                    <MessageSquare className="w-3 h-3" />
                  </div>
                  <div className="bg-white border border-slate-200/80 rounded-2xl rounded-bl-sm px-4 py-3 shadow-2xs flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 typing-dot" />
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 typing-dot" />
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 typing-dot" />
                  </div>
                </div>
              )}

              {showSystemNotice && campaign.systemNotice?.trim() && (
                <div className="text-center text-[11px] text-slate-400 px-4 pt-1 leading-relaxed animate-msg">
                  {campaign.systemNotice}
                </div>
              )}
            </div>

            {/* Bottom Welcome Card + Primary CTA + Quick Message Box */}
            <div className="p-4 pt-2 space-y-2.5">
              <div className="text-center text-[11px] font-medium text-slate-400 tabular-nums">
                {timestampLabel}
              </div>

              {showCtaCard && (
                <div className="bg-white rounded-2xl p-4 shadow-2xs border border-slate-200/80 animate-msg">
                  {campaign.welcomeCardText && (
                    <div className="flex items-start gap-2.5 mb-3.5">
                      <div
                        className="w-6 h-6 rounded-full text-white flex items-center justify-center shrink-0 mt-0.5"
                        style={{ backgroundColor: brandColor }}
                      >
                        <User className="w-3.5 h-3.5" />
                      </div>
                      <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed font-medium">
                        {campaign.welcomeCardText}
                      </p>
                    </div>
                  )}

                  <a
                    href={attributedDestUrl}
                    onClick={handleCtaAction}
                    className="w-full py-3 px-5 rounded-xl text-white font-semibold text-sm text-center flex items-center justify-center gap-2 shadow-md hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer"
                    style={{ backgroundColor: brandColor }}
                  >
                    <span>
                      {isDispatching ? 'Connecting...' : campaign.ctaLabel || 'Start the chat'}
                    </span>
                  </a>
                </div>
              )}

              <form
                onSubmit={handleQuickReplySubmit}
                className="flex items-center gap-1.5 bg-white rounded-xl border border-slate-200 px-3 py-1.5 shadow-2xs"
              >
                <input
                  type="text"
                  value={quickInput}
                  onChange={(e) => setQuickInput(e.target.value)}
                  placeholder="Write a message..."
                  className="flex-1 text-xs bg-transparent focus:outline-none text-slate-700 placeholder:text-slate-400"
                />
                <button
                  type="submit"
                  aria-label="Send message"
                  className="p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                  style={{ color: brandColor }}
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>

              <div className="text-center text-[11px] text-slate-400 font-medium pt-0.5">
                LiveSupport Desk
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
