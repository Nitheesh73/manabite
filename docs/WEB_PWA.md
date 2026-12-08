# Web / PWA (free iPhone access)
Build: `cd app && npx expo export -p web` (needs EXPO_PUBLIC_SUPABASE_URL / _ANON_KEY at build time) -> `app/dist`.
Host `dist` on any free static host (Cloudflare Pages, Netlify, GitHub Pages) with SPA fallback to `/index.html`; needs HTTPS.
iPhone: open the URL in Safari -> Share -> Add to Home Screen. Installable via `public/manifest.webmanifest` + `public/sw.js` (network-first, same-origin GET only).
Add the hosted URL to Supabase Auth redirect list. Web limits: no push notifications on iOS unless installed (iOS 16.4+, not wired), haptics/contacts SMS are native-only.
Verified: export succeeds and app boots with no JS errors (shows "Backend not configured" without env). Not tested against live backend or on iPhone.
