"use client";

import { useSyncExternalStore } from "react";

/**
 * A shared, ticking "now" for relative-time labels ("5m ago").
 *
 * Without this, `relativeTime()` is only evaluated when a component happens to
 * re-render (e.g. when new data arrives), so labels freeze at whatever time the
 * last data refresh happened. One module-level interval drives every
 * subscriber, so a long list of rows costs a single timer.
 */

const TICK_MS = 30_000;

let now = Date.now();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

function tick() {
  now = Date.now();
  for (const l of listeners) l();
}

function onVisibility() {
  if (document.visibilityState === "visible") tick();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (timer == null) {
    now = Date.now();
    timer = setInterval(tick, TICK_MS);
    document.addEventListener("visibilitychange", onVisibility);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer != null) {
      clearInterval(timer);
      timer = null;
      document.removeEventListener("visibilitychange", onVisibility);
    }
  };
}

const getSnapshot = () => now;

export function useNow(): number {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
