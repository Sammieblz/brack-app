import { useSyncExternalStore } from "react";
import * as base from "../responsive-composers/data";
export * from "../responsive-composers/data";
let resolving = false;
const listeners = new Set<() => void>();
export const setAuthResolving = (value: boolean) => {
  resolving = value;
  listeners.forEach((listener) => listener());
};
export function useAuth() {
  const auth = base.useAuth();
  const loading = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => resolving
  );
  return { ...auth, loading };
}
