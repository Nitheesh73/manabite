import { Platform } from 'react-native';

/** A web link to a page of the app, for sharing in chats: the current site on web, the public site elsewhere. */
export function appLink(path: string): string {
  const origin = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : 'https://manabite.pages.dev';
  return `${origin}${path.startsWith('/') ? path : `/${path}`}`;
}
