import { useSyncExternalStore } from "react";
import { useAuth as useReader } from "../library-tasks/data";
let loading = new URLSearchParams(location.search).has("authLoading");
const listeners = new Set<() => void>();
export const authControls = {
  setLoading: (value: boolean) => {
    loading = value;
    listeners.forEach((f) => f());
  },
};
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
};
export function useAuth() {
  const reader = useReader();
  return { ...reader, loading: useSyncExternalStore(subscribe, () => loading) };
}
