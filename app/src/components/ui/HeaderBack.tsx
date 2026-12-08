import { useRouter } from 'expo-router';
import { goBack } from '@/lib/nav';
import { IconButton } from './IconButton';

/**
 * Header back button for screens whose own stack has nothing behind them: the first page of the
 * settings stack, or any page opened straight from a link or a refresh on the web.
 * Goes back through the app's history, or home when there is none.
 */
export function HeaderBack() {
  const router = useRouter();
  return <IconButton icon={router.canGoBack() ? 'chevron-back' : 'home-outline'} label={router.canGoBack() ? 'Back' : 'Home'} onPress={() => goBack(router)} />;
}
