import { Redirect } from 'expo-router';

// OAuth redirect target. The code exchange happens in signInWithOAuthBrowser;
// this route only exists so the deep link resolves.
export default function AuthCallback() {
  return <Redirect href="/" />;
}
