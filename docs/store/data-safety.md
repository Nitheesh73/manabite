# Google Play Data safety: answers matched to what the app actually does
Source of truth: code at the commit in RELEASE_READINESS.md. Alpha must confirm and submit (never auto-submitted).

## Does the app collect or share user data? Yes (collects). Shares for advertising: No. Sells data: No.
| Play category / type | Collected | Shared with third parties | Purpose | Required? | Evidence |
|---|---|---|---|---|---|
| Personal info: Email address | Yes | No | Account management | Required | Supabase Auth email code sign-in |
| Personal info: Name (display name) | Yes | No | App functionality | Required | profiles.display_name |
| Personal info: User IDs | Yes | No | App functionality | Required | auth user id |
| Photos and videos: Photos | Yes (only if user uploads) | No | App functionality | Optional | Storage buckets media/avatars |
| Messages: Other in-app messages | Yes | No | App functionality | Required for chat | messages table |
| App activity / Other user-generated content (reviews, ratings, comments, visits) | Yes | No | App functionality | Required | tables in supabase/migrations |
| Device or other IDs (push token) | Yes, only if notifications enabled | No (Expo push relay is a service provider) | App functionality | Optional | register_device RPC |
| Location (approximate) | **Yes, only if user uses "Eat near me"** | Yes (OpenStreetMap Overpass, to fetch places) | Optional | App functionality | Rounded to ~1 km, not stored by us, not linked to the account; see below |
| Search history | Not stored by us. GIF search terms are sent to KLIPY to get results | See open question 1 | App functionality | Optional | lib/gif.ts |
| Contacts (READ_CONTACTS, optional "Invite from contacts") | No | No | n/a | n/a | Read on device only to pick a friend and open the SMS app; never transmitted or stored by us |
| Financial info, health, calendar, web browsing, audio, files | No | No | n/a | n/a | No such permissions or code |

## Location
**Update 2026-12-08:** "Eat near me" (`app/nearby.tsx`, `lib/nearby.ts`) sends the position rounded to ~2 decimals (~1 km) to the public OpenStreetMap Overpass API (overpass-api.de) to list restaurants. Because it leaves the device, declare Approximate location as collected/shared for app functionality, optional. Our own servers never receive it. City suggestion and sort-by-nearest stay on-device (original analysis below).

## Location: original on-device analysis
Only `ACCESS_COARSE_LOCATION` is requested (`app/app.config.ts`; fine and background location are blocked). It is read in the foreground, only when the user taps "use my location" or sorts by nearest. The coordinates are compared with the city list on the phone (`features/locations/hooks.ts`, `app/(tabs)/explore.tsx`) and are never sent to or stored by our servers. Google treats data processed only on the device as not collected. Restaurant coordinates on map pins are place data entered by users, not the user's location.

## Security practices
- Data encrypted in transit: Yes (HTTPS/TLS to Supabase).
- Users can request deletion: Yes, in app (Profile, Privacy, data and account) AND a web link is required: **web URL still missing (needs Alpha)**.
- Independent security review: No.

## Open questions for Alpha
1. KLIPY receives GIF search words and the IP address. Safest answer: declare "App activity, Search history" as shared with a third party for app functionality. Alternative: remove GIFs.
2. OpenStreetMap tiles and unpkg.com (map screen) see the IP address and viewed map area. IP addresses are not listed as a data type on their own, but the privacy policy already discloses this.
