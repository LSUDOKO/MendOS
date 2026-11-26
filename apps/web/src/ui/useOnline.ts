import { useSyncExternalStore } from "react";

const sub = (f: () => void) => {
  addEventListener("online", f);
  addEventListener("offline", f);
  return () => {
    removeEventListener("online", f);
    removeEventListener("offline", f);
  };
};

export const useOnline = () => useSyncExternalStore(sub, () => navigator.onLine);
