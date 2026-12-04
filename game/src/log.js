// The discovery log: every find is written down with the mission clock,
// newest first, and the panel shows the last eight.
export function createLog() {
  return { entries: [] };
}

/** Add an entry stamped with the mission time left. */
export function addLog(log, timeLeft, text) {
  const total = Math.max(0, Math.ceil(timeLeft));
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  log.entries.unshift({ at: `T-${mm}:${ss}`, text });
  if (log.entries.length > 40) log.entries.length = 40;
}

/** The entries the panel shows. */
export function recentLog(log, n = 8) {
  return log.entries.slice(0, n);
}
