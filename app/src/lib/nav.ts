import type { useRouter } from 'expo-router';

/**
 * Back/close that always goes somewhere. On the web a page can be opened straight from a link or a refresh,
 * with no history to go back to, and a plain back does nothing; in that case go home instead.
 */
export function goBack(router: ReturnType<typeof useRouter>) {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
