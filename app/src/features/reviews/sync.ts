import NetInfo from '@react-native-community/netinfo';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useAuth } from '../auth/AuthProvider';
import { flushReviewQueue } from './queue';

/** Deliver queued reviews on launch, on reconnect and when the app returns to the foreground. Mount once. */
export function useReviewQueueSync() {
  const { userId } = useAuth();
  const qc = useQueryClient();
  useEffect(() => {
    if (!userId) return;
    const run = () => void flushReviewQueue(userId, qc).catch(() => {});
    run();
    const net = NetInfo.addEventListener((s) => { if (s.isConnected) run(); });
    const app = AppState.addEventListener('change', (st) => { if (st === 'active') run(); });
    return () => { net(); app.remove(); };
  }, [userId, qc]);
}
