Deploy (needs a Supabase project): `supabase functions deploy push --no-verify-jwt`, set secret `PUSH_WEBHOOK_SECRET`,
then Dashboard → Database → Webhooks: INSERT on `public.notifications` → this function, header `x-webhook-secret`.
