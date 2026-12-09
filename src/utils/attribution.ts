import { Campaign, CampaignFormDraft } from '../types/campaign';

const NINETY_DAYS_SECONDS = 90 * 24 * 60 * 60;
const STANDARD_META_EVENTS = new Set([
  'Lead',
  'CompleteRegistration',
  'Purchase',
  'InitiateCheckout',
  'Contact',
  'Subscribe',
  'ViewContent',
]);

declare global {
  interface Window {
    fbq?: ((...args: unknown[]) => void) & {
      callMethod?: (...args: unknown[]) => void;
      queue?: unknown[];
      loaded?: boolean;
      version?: string;
      push?: (...args: unknown[]) => void;
    };
    _fbq?: unknown;
    __initializedPixelIds?: Set<string>;
  }
}

export interface AttributionContext {
  fbclid: string;
  fbc: string;
  fbp: string;
  capturedFromUrl: boolean;
}

export function getCookie(name: string): string {
  if (typeof document === 'undefined') return '';
  const encodedName = `${encodeURIComponent(name)}=`;
  const parts = document.cookie.split(';');
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(encodedName)) {
      return decodeURIComponent(trimmed.slice(encodedName.length));
    }
  }
  return '';
}

export function setCookie90Days(name: string, value: string): void {
  if (typeof document === 'undefined' || !value) return;
  const secureFlag = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(
    value
  )}; max-age=${NINETY_DAYS_SECONDS}; path=/; SameSite=Lax${secureFlag}`;
}

export function formatFbcCookieValue(fbclid: string, timestampMs: number = Date.now()): string {
  const clean = fbclid.trim();
  if (!clean) return '';
  return `fb.1.${timestampMs}.${clean}`;
}

/**
 * Captures `fbclid` from URL query params, formats official `_fbc` cookie (`fb.1.<ts>.<fbclid>`),
 * persists it in a 90-day cookie, and returns `{ fbclid, fbc, fbp }`.
 */
export function captureAttributionFromUrl(searchString?: string): AttributionContext {
  const search =
    searchString !== undefined
      ? searchString
      : typeof window !== 'undefined'
        ? window.location.search
        : '';
  const params = new URLSearchParams(search);
  const incomingFbclid = (params.get('fbclid') || '').trim();

  let fbc = getCookie('_fbc');
  const fbp = getCookie('_fbp');
  let capturedFromUrl = false;

  if (incomingFbclid) {
    capturedFromUrl = true;
    // Reuse existing _fbc only if it already wraps this exact fbclid, otherwise refresh with current timestamp
    const existingSuffix = fbc.split('.').slice(3).join('.');
    if (!fbc || existingSuffix !== incomingFbclid) {
      fbc = formatFbcCookieValue(incomingFbclid, Date.now());
      setCookie90Days('_fbc', fbc);
    }
  }

  return {
    fbclid: incomingFbclid || (fbc ? fbc.split('.').slice(3).join('.') : ''),
    fbc,
    fbp,
    capturedFromUrl,
  };
}

/**
 * Injects Meta Pixel base script via standard DOM script element creation
 * (no HTML comments inside module scripts) and initializes the given Pixel ID.
 */
export function injectAndInitMetaPixel(pixelId: string, trackPageView: boolean = true): boolean {
  const cleanId = (pixelId || '').trim();
  if (!/^\d{10,20}$/.test(cleanId) || typeof document === 'undefined') {
    return false;
  }

  if (!window.fbq) {
    const fbqStub = function (...args: unknown[]) {
      if (fbqStub.callMethod) {
        fbqStub.callMethod(...args);
      } else if (fbqStub.queue) {
        fbqStub.queue.push(args);
      }
    } as NonNullable<Window['fbq']>;

    fbqStub.push = (...args: unknown[]) => {
      if (fbqStub.queue) fbqStub.queue.push(args);
    };
    fbqStub.loaded = true;
    fbqStub.version = '2.0';
    fbqStub.queue = [];
    window.fbq = fbqStub;
    if (!window._fbq) window._fbq = fbqStub;

    const scriptEl = document.createElement('script');
    scriptEl.async = true;
    scriptEl.src = 'https://connect.facebook.net/en_US/fbevents.js';
    const firstScript = document.getElementsByTagName('script')[0];
    if (firstScript && firstScript.parentNode) {
      firstScript.parentNode.insertBefore(scriptEl, firstScript);
    } else {
      document.head.appendChild(scriptEl);
    }
  }

  if (!window.__initializedPixelIds) {
    window.__initializedPixelIds = new Set();
  }

  if (!window.__initializedPixelIds.has(cleanId)) {
    window.fbq('init', cleanId);
    window.__initializedPixelIds.add(cleanId);
  }

  if (trackPageView) {
    window.fbq('track', 'PageView');
  }

  return true;
}

/**
 * Builds the CTA destination URL with `fbclid`, `fbc`, and UTM parameters appended.
 * Incoming URL UTMs take precedence; campaign-configured UTMs act as fallbacks.
 */
export function buildAttributedRedirectUrl(
  campaign: Pick<
    Campaign | CampaignFormDraft,
    'redirectUrl' | 'utmSource' | 'utmMedium' | 'utmCampaign' | 'utmContent' | 'utmTerm'
  >,
  attribution: Pick<AttributionContext, 'fbclid' | 'fbc'>,
  incomingSearch?: string
): string {
  const rawUrl = (campaign.redirectUrl || '').trim();
  if (!rawUrl || rawUrl === '#') return '#';
  const baseUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;

  try {
    const dest = new URL(baseUrl);
    const incoming = new URLSearchParams(
      incomingSearch !== undefined
        ? incomingSearch
        : typeof window !== 'undefined'
          ? window.location.search
          : ''
    );

    if (attribution.fbclid && !dest.searchParams.has('fbclid')) {
      dest.searchParams.set('fbclid', attribution.fbclid);
    }
    if (attribution.fbc && !dest.searchParams.has('fbc')) {
      dest.searchParams.set('fbc', attribution.fbc);
    }

    const utmPairs: [string, string][] = [
      ['utm_source', incoming.get('utm_source') || campaign.utmSource || ''],
      ['utm_medium', incoming.get('utm_medium') || campaign.utmMedium || ''],
      ['utm_campaign', incoming.get('utm_campaign') || campaign.utmCampaign || ''],
      ['utm_content', incoming.get('utm_content') || campaign.utmContent || ''],
      ['utm_term', incoming.get('utm_term') || campaign.utmTerm || ''],
    ];

    for (const [key, val] of utmPairs) {
      const trimmed = val.trim();
      if (trimmed && !dest.searchParams.has(key)) {
        dest.searchParams.set(key, trimmed);
      }
    }

    return dest.toString();
  } catch {
    return baseUrl;
  }
}

export interface PixelEventPayloadSummary {
  method: 'track' | 'trackCustom';
  eventName: string;
  params: Record<string, string | number>;
}

export function buildMetaPixelEventPayload(
  campaign: Pick<
    Campaign | CampaignFormDraft,
    'ctaLabel' | 'pixelEvent' | 'customPixelEvent' | 'pixelValue' | 'pixelCurrency'
  > & { id?: string; slug?: string },
  attribution: AttributionContext,
  destUrl: string
): PixelEventPayloadSummary {
  const eventName =
    campaign.pixelEvent === 'Custom'
      ? (campaign.customPixelEvent || 'CustomButtonClick').trim() || 'CustomButtonClick'
      : campaign.pixelEvent || 'Lead';

  const isStandard = STANDARD_META_EVENTS.has(eventName);
  const params: Record<string, string | number> = {
    content_name: campaign.ctaLabel || 'Start the chat',
    content_category: 'LiveChat CTA Button',
    campaign_id: campaign.id || campaign.slug || '',
    destination_url: destUrl,
  };

  if (attribution.fbclid) {
    params.fbclid = attribution.fbclid;
  }
  if (attribution.fbc) {
    params.fbc = attribution.fbc;
  }
  if (attribution.fbp) {
    params.fbp = attribution.fbp;
  }

  const numericValue = parseFloat(campaign.pixelValue || '');
  if (!Number.isNaN(numericValue) && numericValue > 0) {
    params.value = numericValue;
    params.currency = campaign.pixelCurrency || 'PHP';
  }

  return {
    method: isStandard ? 'track' : 'trackCustom',
    eventName,
    params,
  };
}

export function fireMetaPixelCtaEvent(
  campaign: Campaign,
  attribution: AttributionContext,
  destUrl: string
): { fired: boolean; summary: PixelEventPayloadSummary } {
  const summary = buildMetaPixelEventPayload(campaign, attribution, destUrl);
  const cleanId = (campaign.pixelId || '').trim();
  let fired = false;

  if (/^\d{10,20}$/.test(cleanId)) {
    injectAndInitMetaPixel(cleanId, false);
    if (typeof window.fbq === 'function') {
      window.fbq(summary.method, summary.eventName, summary.params);
      fired = true;
    }
  }

  return { fired, summary };
}
