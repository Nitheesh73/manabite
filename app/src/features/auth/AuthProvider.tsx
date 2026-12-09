import type { Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { usePreferences } from '@/lib/preferences';
import { useDrafts } from '@/lib/drafts';
import { disablePush } from '../notifications/push';
import { supabase } from '@/lib/supabase';
import { clearOfflineCache } from '@/lib/offlineCache';

interface AuthState {
  session: Session | null;
  userId: string | null;
  initializing: boolean;
  signOut: () => Promise<void>;
}
const AuthContext = createContext<AuthState>({ session: null, userId: null, initializing: true, signOut: async () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [initializing, setInitializing] = useState(true);
  const qc = useQueryClient();

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setInitializing(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, next) => {
      setSession((prev) => {
        // Account switch or sign-out: wipe every cached byte of group data.
        if (event === 'SIGNED_OUT' || (prev?.user.id && next?.user.id && prev.user.id !== next.user.id)) {
          qc.clear();
          usePreferences.getState().resetForSignOut();
          useDrafts.getState().clearAll();
          void clearOfflineCache();
        }
        return next;
      });
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [qc]);

  const signOut = async () => {
    await disablePush().catch(() => {});
    await supabase.auth.signOut({ scope: 'local' });
  };

  return (
    <AuthContext.Provider value={{ session, userId: session?.user.id ?? null, initializing, signOut }}>{children}</AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
export function useUserId(): string {
  const { userId } = useAuth();
  if (!userId) throw new Error('useUserId called while signed out');
  return userId;
}
