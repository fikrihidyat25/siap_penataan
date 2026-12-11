"use client";
import { useEffect, useState } from "react";
// Callers memoize the loader to tie each result to its inputs.
export function useLoad<T>(load: () => Promise<T>, externalRevision = 0) {
  const [revision, refresh] = useState(0);
  const [result, setResult] = useState<{
    load: typeof load;
    revision: number;
    data?: T;
    error?: string;
  }>();
  useEffect(() => {
    let active = true;
    load()
      .then((data) => {
        if (active) setResult({ load, revision, data });
      })
      .catch((cause: unknown) => {
        if (active)
          setResult({
            load,
            revision,
            error: cause instanceof Error ? cause.message : "Permintaan gagal.",
          });
      });
    return () => {
      active = false;
    };
  }, [load, revision, externalRevision]);
  const current =
    result?.load === load && result.revision === revision ? result : undefined;
  return {
    data: current?.data,
    error: current?.error,
    reload: () => refresh((value) => value + 1),
  };
}
