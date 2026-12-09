export type PixelEventName =
  | 'Lead'
  | 'CompleteRegistration'
  | 'Purchase'
  | 'InitiateCheckout'
  | 'Contact'
  | 'Subscribe'
  | 'ViewContent'
  | 'Custom';

export const PIXEL_EVENT_OPTIONS: { value: PixelEventName; label: string }[] = [
  { value: 'Lead', label: 'Lead (Recommended for Chat / Sign Up)' },
  { value: 'CompleteRegistration', label: 'CompleteRegistration' },
  { value: 'Purchase', label: 'Purchase' },
  { value: 'InitiateCheckout', label: 'InitiateCheckout' },
  { value: 'Contact', label: 'Contact' },
  { value: 'Subscribe', label: 'Subscribe' },
  { value: 'ViewContent', label: 'ViewContent' },
  { value: 'Custom', label: 'Custom Event Name...' },
];

export const CTA_PRESETS = [
  'Start the chat',
  'Install',
  'Sign Up',
  'Get App',
] as const;

export const CURRENCY_OPTIONS = ['PHP', 'USD', 'SGD', 'MYR', 'IDR', 'THB', 'EUR'] as const;

export interface CampaignBubble {
  text: string;
  includeLink: boolean;
}

export interface CampaignData {
  ownerId: string;
  campaignName: string;
  brandName: string;
  eyebrow: string;
  headline: string;
  subtext: string;
  agentName: string;
  agentTitle: string;
  welcomeCardText: string;
  systemNotice: string;
  ctaLabel: string;
  brandColor: string;
  redirectUrl: string;
  pixelId: string;
  pixelEvent: PixelEventName;
  customPixelEvent: string;
  pixelValue: string;
  pixelCurrency: string;
  pixelDelay: number;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmContent: string;
  utmTerm: string;
  bubbles: CampaignBubble[];
  views: number;
  clicks: number;
  fbclidHits: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Campaign extends CampaignData {
  id: string;
}

export interface CampaignFormDraft {
  slug: string;
  campaignName: string;
  brandName: string;
  eyebrow: string;
  headline: string;
  subtext: string;
  agentName: string;
  agentTitle: string;
  welcomeCardText: string;
  systemNotice: string;
  ctaLabel: string;
  brandColor: string;
  redirectUrl: string;
  pixelId: string;
  pixelEvent: PixelEventName;
  customPixelEvent: string;
  pixelValue: string;
  pixelCurrency: string;
  pixelDelay: number;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmContent: string;
  utmTerm: string;
  bubbles: CampaignBubble[];
}

export const CAMPAIGN_ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;
export const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;
export const PIXEL_ID_REGEX = /^(|[0-9]{10,20})$/;

export function generate8DigitSlug(): string {
  return Math.floor(10000000 + Math.random() * 90000000).toString();
}

export function sanitizeSlug(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

export function createDefaultDraft(slug?: string): CampaignFormDraft {
  const id = slug || generate8DigitSlug();
  return {
    slug: id,
    campaignName: `Support Campaign #${id.slice(-4)}`,
    brandName: 'LiveChat',
    eyebrow: 'CHAT WITH OUR SUPPORT TEAM',
    headline: 'Hello!',
    subtext:
      'Get instant, personalized support with our live chat feature. Get answers to your questions by interacting with the chat box.',
    agentName: 'Agent Kim',
    agentTitle: 'Product Expert',
    welcomeCardText: 'Welcome! Tap the button below to continue with our support team.',
    systemNotice: '',
    ctaLabel: 'Start the chat',
    brandColor: '#1D5CE6',
    redirectUrl: 'https://example.com/register',
    pixelId: '',
    pixelEvent: 'Lead',
    customPixelEvent: '',
    pixelValue: '',
    pixelCurrency: 'PHP',
    pixelDelay: 350,
    utmSource: 'facebook',
    utmMedium: 'paid_social',
    utmCampaign: id,
    utmContent: '',
    utmTerm: '',
    bubbles: [
      { text: 'Hello. How may I help you?', includeLink: false },
      {
        text: "It's nice to meet you! Tap the button below to continue.",
        includeLink: false,
      },
    ],
  };
}

export function createSample20036233Draft(): CampaignFormDraft {
  return {
    slug: '20036233',
    campaignName: 'Sample Support Promo (20036233)',
    brandName: 'LiveChat',
    eyebrow: 'CHAT WITH OUR SUPPORT TEAM',
    headline: 'Hello!',
    subtext:
      'Get instant, personalized support with our live chat feature. Get answers to your questions by interacting with the chat box. Remember to rate your conversations to help other users.',
    agentName: 'Agent Kim',
    agentTitle: 'Product Expert',
    welcomeCardText: 'Welcome! Tap the button below to connect directly and claim your offer.',
    systemNotice: 'Chat ended automatically due to your inactivity. Feel free to start it again.',
    ctaLabel: 'Start the chat',
    brandColor: '#1D5CE6',
    redirectUrl: 'https://example.com/register',
    pixelId: '',
    pixelEvent: 'Lead',
    customPixelEvent: '',
    pixelValue: '',
    pixelCurrency: 'PHP',
    pixelDelay: 350,
    utmSource: 'facebook',
    utmMedium: 'cpc',
    utmCampaign: 'promo_20036233',
    utmContent: 'livechat_cta',
    utmTerm: '',
    bubbles: [
      { text: 'Hello. How may I help you?', includeLink: false },
      {
        text: "It's nice to meet you! Tap the button below to register and claim your offer.",
        includeLink: false,
      },
    ],
  };
}

/**
 * Enforces strict blueprint constraints prior to Firestore writes.
 */
export function normalizeDraftForFirestore(draft: CampaignFormDraft): Omit<
  CampaignData,
  'ownerId' | 'views' | 'clicks' | 'fbclidHits' | 'createdAt' | 'updatedAt'
> {
  const cleanColor = HEX_COLOR_REGEX.test(draft.brandColor.trim())
    ? draft.brandColor.trim()
    : '#1D5CE6';
  const rawPixel = draft.pixelId.replace(/\D/g, '').slice(0, 20);
  const cleanPixelId = PIXEL_ID_REGEX.test(rawPixel) ? rawPixel : '';
  const cleanDelay = Math.min(Math.max(Math.round(Number(draft.pixelDelay) || 350), 100), 2000);
  const cleanCurrency = (draft.pixelCurrency || 'PHP').trim().slice(0, 6) || 'PHP';

  const sanitizedBubbles: CampaignBubble[] = (draft.bubbles || [])
    .map((b) => ({
      text: (b.text || '').trim().slice(0, 500),
      includeLink: Boolean(b.includeLink),
    }))
    .filter((b) => b.text.length > 0)
    .slice(0, 10);

  if (sanitizedBubbles.length === 0) {
    sanitizedBubbles.push({ text: 'Hello. How may I help you?', includeLink: false });
  }

  const rawRedirect = (draft.redirectUrl || '').trim();
  const normalizedRedirect =
    !rawRedirect || rawRedirect === '#'
      ? '#'
      : /^https?:\/\//i.test(rawRedirect)
        ? rawRedirect
        : `https://${rawRedirect}`;

  return {
    campaignName: (draft.campaignName || 'Untitled Campaign').trim().slice(0, 120) || 'Untitled Campaign',
    brandName: (draft.brandName || 'LiveChat').trim().slice(0, 80) || 'LiveChat',
    eyebrow: (draft.eyebrow || '').trim().slice(0, 120),
    headline: (draft.headline || 'Hello!').trim().slice(0, 120) || 'Hello!',
    subtext: (draft.subtext || '').trim().slice(0, 600),
    agentName: (draft.agentName || 'Agent Kim').trim().slice(0, 80) || 'Agent Kim',
    agentTitle: (draft.agentTitle || '').trim().slice(0, 80),
    welcomeCardText: (draft.welcomeCardText || '').trim().slice(0, 400),
    systemNotice: (draft.systemNotice || '').trim().slice(0, 300),
    ctaLabel: (draft.ctaLabel || 'Start the chat').trim().slice(0, 60) || 'Start the chat',
    brandColor: cleanColor,
    redirectUrl: normalizedRedirect.slice(0, 500),
    pixelId: cleanPixelId,
    pixelEvent: draft.pixelEvent || 'Lead',
    customPixelEvent: (draft.customPixelEvent || '').trim().slice(0, 64),
    pixelValue: (draft.pixelValue || '').trim().slice(0, 20),
    pixelCurrency: cleanCurrency.length >= 3 ? cleanCurrency : 'PHP',
    pixelDelay: cleanDelay,
    utmSource: (draft.utmSource || '').trim().slice(0, 80),
    utmMedium: (draft.utmMedium || '').trim().slice(0, 80),
    utmCampaign: (draft.utmCampaign || '').trim().slice(0, 80),
    utmContent: (draft.utmContent || '').trim().slice(0, 80),
    utmTerm: (draft.utmTerm || '').trim().slice(0, 80),
    bubbles: sanitizedBubbles,
  };
}
