"use client";
import { useEffect, useState } from "react";

const changeEvent = "siap-workspace-change";
export function notifyDataChange() {
  window.dispatchEvent(new Event(changeEvent));
  try {
    localStorage.setItem(changeEvent, crypto.randomUUID());
  } catch {
    // The current tab still receives the event when storage is unavailable.
  }
}
export function useDataRevision() {
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const refresh = () => setRevision((n) => n + 1);
    const onStorage = (event: StorageEvent) => {
      if (event.key === changeEvent) refresh();
    };
    const onVisible = () => {
      if (
        document.visibilityState === "visible" &&
        !document.querySelector("dialog[open]")
      )
        refresh();
    };
    window.addEventListener(changeEvent, refresh);
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener(changeEvent, refresh);
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  return revision;
}
