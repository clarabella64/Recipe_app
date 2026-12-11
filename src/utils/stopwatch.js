// A tiny stopwatch, so the app can show how long Claude or Fuelin took (for the speed targets in docs/speed-targets.md).
// Start one with startStopwatch(); calling what it gives back returns the whole seconds since then.
export function startStopwatch(now = Date.now) {
  const start = now();
  return () => Math.max(0, Math.round((now() - start) / 1000));
}

// "1 second", "34 seconds", "2 min 5 s".
export function sayTime(seconds) {
  if (seconds < 60) return `${seconds} ${seconds === 1 ? 'second' : 'seconds'}`;
  return `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
}
