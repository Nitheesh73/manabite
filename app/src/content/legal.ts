// Single source for in-app legal text. `node scripts/export-legal.ts` writes
// docs/legal/*.md for hosting. Placeholders in [brackets] must be filled in by
// the account owner before store submission.
export const LEGAL_UPDATED = '2026-12-07';

export const legal = {
  privacy: {
    title: 'Privacy Policy',
    body: `ManaBite ("we") is a private, invite-only app for friends to remember restaurants and dishes together. This policy explains what we collect and why.

## What we collect
- **Account:** your email address, or the identifier provided by Sign in with Apple / Google.
- **Profile (optional):** display name, username, photo or avatar, bio, hometown, food preferences, and other details you choose to add. Birthday is optional and never shown to others.
- **Content you post:** restaurants, dishes, ratings, reviews, comments, reactions, photos, visits, collections and group chat messages. This content is visible only to members of the group you post it in.
- **Location (optional):** only while the app is open and only when you tap a feature that uses it (suggest your city, sort by distance). Approximate location is read on your phone and compared with a city list there. It is not sent to our servers or stored, and we never use background location. If you open "Eat near me", a position rounded to about 1 km is sent to the public OpenStreetMap Overpass service to find restaurants; we do not receive or store it.
- **Device token (optional):** if you enable notifications, to deliver them.
- **Diagnostics:** we do not run analytics or crash-reporting tools in the app.

## What we do not collect
If you choose "Invite from contacts", the app reads your phone contacts on your device only to let you pick a friend and text them an invite code. Contacts are never uploaded or stored by us. We do not collect advertising identifiers, or background location. We do not sell personal data, show ads, or send chat or review content to analytics providers.

## Services that receive some data
- **Supabase** stores your account and content (above).
- **Google (Gmail)** delivers sign-in code emails.
- **Expo** relays push notifications if you turn them on (your device token and the notification text).
- **KLIPY** receives your search words and your IP address when you search for GIFs in chat.
- **OpenStreetMap and unpkg.com** serve map tiles and map code when you open the map, so they see your IP address and which map area you view. The restaurant locations on the map are not sent to them.
- **Jitsi Meet (meet.jit.si)** handles group calls if you start or join one. Calls are not recorded by ManaBite.

## How data is protected
Data is stored with our infrastructure provider (Supabase, hosted in the United States, AWS us-east-2 (Ohio)). Access is enforced on the server so only members of a group can read that group's content. Photos are stored privately and shared through short-lived links. Group chat is encrypted in transit (TLS) and at rest by our provider; it is **not** end-to-end encrypted.

## Your choices
- Edit or delete your reviews, comments and messages at any time.
- Make your profile details private (Profile → Edit profile).
- Export your data (Profile → Privacy, data & account → Export).
- Delete your account in the app (Profile → Privacy, data & account → Delete account) or at https://manabite.manabite.workers.dev/delete-account/. Deletion removes your account, profile, reviews, comments, reactions, visits, private collections and uploaded photos, and erases your message text. Restaurants and dishes you added remain with your groups without your name.

## Children
ManaBite is not directed to children under 13 (or the minimum age in your country) and we do not knowingly collect their data.

## Contact
manabite.app@gmail.com

Last updated: ${'2026-12-07'}`,
  },
  terms: {
    title: 'Terms of Service',
    body: `By using ManaBite you agree to these terms.

1. **Private groups.** You may only invite people you know. Group owners and admins manage membership and may remove content that breaks the Community Guidelines.
2. **Your content.** You own what you post. You give ManaBite a limited licence to store and show it to the members of the group you posted it in, solely to operate the app.
3. **Accuracy.** Ratings, dietary tags (for example Halal, vegan, allergens) and prices are personal opinions or self-reported information, not guarantees. Always confirm with the restaurant.
4. **Acceptable use.** No harassment, hate, sexual content, threats, spam, illegal content, or sharing other people's private information. No attempts to access groups you are not a member of.
5. **Third-party services.** Maps links open Apple Maps or Google Maps under their own terms.
6. **Termination.** You can delete your account at any time. We may suspend accounts that violate these terms.
7. **No warranty.** The app is provided "as is" without warranties to the extent permitted by law.
8. **Changes.** We will notify you in the app before material changes take effect.

Contact: manabite.app@gmail.com. Last updated: 2026-12-07.`,
  },
  guidelines: {
    title: 'Community Guidelines',
    body: `ManaBite works because friends trust each other's taste. Please:

- **Be honest and kind.** Review the food, not the people. Criticism is fine; insults are not.
- **Keep it real.** Only rate places and dishes you actually tried.
- **Respect privacy.** Don't post photos of people who haven't agreed, or anyone's personal information.
- **No harmful content.** Harassment, hate speech, sexual content, threats, spam and illegal content are not allowed.
- **Dietary info is a hint.** Mark Halal, vegetarian or allergen info as what you observed or were told.

## Reporting and blocking
Long-press a chat message, or tap Report on a review, comment or profile. Reports go to your group's admins, who can delete content and remove members. Blocking someone hides their messages, reviews and comments from you.

## Support
Email manabite.app@gmail.com. We aim to respond within 2 business days. For urgent safety concerns contact local emergency services.`,
  },
} as const;
export type LegalDoc = keyof typeof legal;
