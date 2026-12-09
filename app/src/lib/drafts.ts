import Storage from 'expo-sqlite/kv-store';
import { useEffect, useRef } from 'react';
import type { FieldValues, UseFormReturn } from 'react-hook-form';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { toast } from '@/components/ui/Dialog';

/**
 * Half-filled forms survive Back, closing the app and reloads: what you typed is kept per form
 * until you save it. Wiped on sign-out (it can hold group-private notes).
 */
interface DraftsState {
  drafts: Record<string, { values: unknown; at: number }>;
  put: (key: string, values: unknown) => void;
  clear: (key: string) => void;
  clearAll: () => void;
}

const WEEK = 7 * 24 * 3600 * 1000;

export const useDrafts = create<DraftsState>()(
  persist(
    (set) => ({
      drafts: {},
      put: (key, values) => set((s) => ({ drafts: { ...s.drafts, [key]: { values, at: Date.now() } } })),
      clear: (key) => set((s) => { const d = { ...s.drafts }; delete d[key]; return { drafts: d }; }),
      clearAll: () => set({ drafts: {} }),
    }),
    { name: 'manabite-drafts', storage: createJSONStorage(() => Storage) },
  ),
);

/** True when a draft has something the person actually typed (not just defaults). */
export function hasContent(values: unknown, ignore: string[] = []): boolean {
  if (!values || typeof values !== 'object') return false;
  return Object.entries(values as Record<string, unknown>).some(([k, v]) => {
    if (ignore.includes(k)) return false;
    if (typeof v === 'string') return v.trim().length > 0;
    if (Array.isArray(v)) return v.length > 0;
    return v === true || typeof v === 'number';
  });
}

/** Restore a saved draft into the form once, then keep saving as the person types. */
export function useFormDraft<T extends FieldValues>(key: string | null, form: Pick<UseFormReturn<T>, 'watch' | 'reset' | 'getValues'>, ignore: string[] = []) {
  const restored = useRef<string | null>(null);
  const { watch, reset, getValues } = form;
  useEffect(() => {
    if (!key || restored.current === key) return;
    restored.current = key;
    const d = useDrafts.getState().drafts[key];
    if (d && Date.now() - d.at < WEEK && hasContent(d.values, ignore)) {
      reset({ ...getValues(), ...(d.values as T) });
      toast('Picked up where you left off ✍️');
    }
  }, [key, reset, getValues, ignore]);
  useEffect(() => {
    if (!key) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const sub = watch((values) => {
      clearTimeout(t);
      t = setTimeout(() => {
        if (hasContent(values, ignore)) useDrafts.getState().put(key, values);
        else useDrafts.getState().clear(key);
      }, 250);
    });
    return () => { clearTimeout(t); sub.unsubscribe(); };
  }, [key, watch, ignore]);
  return () => { if (key) useDrafts.getState().clear(key); };
}
