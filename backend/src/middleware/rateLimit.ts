/** Limiteur simple par socket : max `limit` évènements par fenêtre `windowMs`. */
export function createRateLimiter(limit = 20, windowMs = 2000) {
  let times: number[] = [];
  return () => {
    const now = Date.now();
    times = times.filter((t) => now - t < windowMs);
    if (times.length >= limit) return false;
    times.push(now);
    return true;
  };
}
