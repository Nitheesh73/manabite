Send SMS auth hook: sign-in codes go out as normal texts from an Android phone running the open-source
SMS Gateway for Android (https://sms-gate.app, Cloud server mode). Free; uses that phone's plan.

Deploy: `supabase functions deploy send-sms --no-verify-jwt --use-api`
Secrets (Dashboard > Edge Functions > Secrets, never in git): SMSGATE_USERNAME, SMSGATE_PASSWORD (from the app's
Cloud server section), SEND_SMS_HOOK_SECRET (the `v1,whsec_...` value from Auth > Hooks).
Dashboard: Auth > Hooks > Send SMS hook, HTTPS, URL `https://<ref>.supabase.co/functions/v1/send-sms`;
Auth > Sign In / Providers > Phone: on. The app shows phone sign-in only when the Phone provider is on.
