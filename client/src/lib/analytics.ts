/**
 * Umami Analytics Helper for Tech Station
 * Uses VITE_UMAMI_SCRIPT_URL and VITE_UMAMI_WEBSITE_ID (no duplicate injection).
 */

declare global {
  interface Window {
    umami?: {
      track: (
        eventName?: string | Record<string, unknown>,
        eventData?: Record<string, unknown>
      ) => void;
      identify?: (data: Record<string, unknown>) => void;
    };
  }
}

const UMAMI_SCRIPT_ATTR = 'data-tech-station-umami';

export function isUmamiConfigured(): boolean {
  const scriptUrl = (import.meta.env.VITE_UMAMI_SCRIPT_URL || '').trim();
  const websiteId = (import.meta.env.VITE_UMAMI_WEBSITE_ID || '').trim();
  return Boolean(scriptUrl && websiteId);
}

/**
 * Injects the Umami tracking script once if configured via environment variables.
 * Safe no-op when unconfigured, already present, or running outside a browser.
 */
export function initUmamiAnalytics(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const scriptUrl = (import.meta.env.VITE_UMAMI_SCRIPT_URL || '').trim();
  const websiteId = (import.meta.env.VITE_UMAMI_WEBSITE_ID || '').trim();

  if (!scriptUrl || !websiteId) return;

  // Prevent duplicate injection
  const existing = document.querySelector(
    `script[${UMAMI_SCRIPT_ATTR}="true"], script[data-website-id="${websiteId}"]`
  );
  if (existing) return;

  const script = document.createElement('script');
  script.defer = true;
  script.src = scriptUrl;
  script.setAttribute('data-website-id', websiteId);
  script.setAttribute(UMAMI_SCRIPT_ATTR, 'true');
  document.head.appendChild(script);
}

/**
 * Safely tracks a custom event with Umami Analytics.
 * Never throws if Umami is blocked, unavailable, or not configured.
 */
export function trackEvent(
  eventName: string,
  eventData?: Record<string, unknown>
): void {
  if (typeof window === 'undefined') return;
  try {
    if (window.umami && typeof window.umami.track === 'function') {
      if (eventData && Object.keys(eventData).length > 0) {
        window.umami.track(eventName, eventData);
      } else {
        window.umami.track(eventName);
      }
    }
  } catch {
    // Swallow analytics errors so user flows are never interrupted
  }
}
