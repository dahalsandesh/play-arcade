const METRICS_ENDPOINT = 'https://play-arcade-api.dahalsandesh55.workers.dev/api/event';
const VISIT_KEY = 'play_arcade_visit_ts';

function detectDevice() {
  if (typeof window === 'undefined') return 'desktop';
  const isMobile = window.innerWidth < 768 || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || '');
  return isMobile ? 'mobile' : 'desktop';
}

export function trackEvent(event, game = '') {
  try {
    const payload = JSON.stringify({ event, game, device: detectDevice() });
    if (navigator.sendBeacon) {
      navigator.sendBeacon(METRICS_ENDPOINT, new Blob([payload], { type: 'application/json' }));
    } else {
      fetch(METRICS_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    }
  } catch { /* silent */ }
}

export function trackVisitOnce() {
  try {
    const last = Number(sessionStorage.getItem(VISIT_KEY) || 0);
    if (Date.now() - last < 30 * 60 * 1000) return;
    sessionStorage.setItem(VISIT_KEY, String(Date.now()));
    trackEvent('visit');
  } catch { /* silent */ }
}
