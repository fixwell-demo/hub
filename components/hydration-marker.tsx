"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

// Renders only in the browser, so its presence shows that client scripts ran.
export function HydrationMarker() {
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  return mounted ? <span data-testid="hydrated" hidden /> : null;
}
