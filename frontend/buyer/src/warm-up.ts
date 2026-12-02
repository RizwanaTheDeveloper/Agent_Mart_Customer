import { sellerAddress } from './seller/config';
import { warmTargets } from './warm-targets';

let last = 0;

// Free hosting puts idle services to sleep, and the first visit then shows a "service waking up" page for up to a minute.
// A quiet request when the app opens wakes them while the person is still signing in. No account data is sent.
export function warmServices() {
  if (Date.now() - last < 4 * 60 * 1000) return;
  last = Date.now();
  let seller = '';
  try { seller = sellerAddress().url; } catch { /* The Seller address is not configured. */ }
  for (const url of warmTargets({ auth: process.env.EXPO_PUBLIC_AUTH_API_URL, api: process.env.EXPO_PUBLIC_API_URL, seller })) {
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 90000);
    void fetch(url, { signal: controller.signal, credentials: 'omit', cache: 'no-store' }).catch(() => undefined).finally(() => clearTimeout(timer));
  }
}
