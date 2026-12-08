# Maestro end-to-end flows (free, open source)
These flows are WRITTEN but have not been run yet: no emulator was available in the repo sandbox. Run them on a device or emulator with the preview build installed (package `app.manabite.mobile.preview`).

Setup: `curl -Ls https://get.maestro.mobile.dev | bash`, then from the repo root:
`maestro test .maestro/01-auth.yaml -e EMAIL=you@example.com -e OTP=123456`

Email codes cannot be automated against the hosted project. Either type the code by hand (use `-e OTP=` after receiving it), or use the local Supabase stack, where Mailpit shows the code.

Order: 01 auth, 02 groups and invites, 03 restaurant, 04 dish and review, 05 chat, 06 polls, 07 account deletion (destructive, throwaway account only).
When a flow fails because of a changed label, update the flow; the `id:` selectors map to `testID`s in the app.
