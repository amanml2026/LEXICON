export interface AutocompleteSuggestion {
  word: string;
  source: "saved" | "recent" | "cached" | "datamuse";
}

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[n];
}

export function getLocalFuzzySuggestions(
  query: string,
  pools: { saved: string[]; recent: string[]; cached: string[] },
  limit = 6
): AutocompleteSuggestion[] {
  const q = query.toLowerCase().trim();
  if (!q) return [];

  const candidates = new Map<string, { source: "saved" | "recent" | "cached"; score: number }>();

  const consider = (word: string, source: "saved" | "recent" | "cached") => {
    const w = word.toLowerCase().trim();
    if (!w) return;

    let score = -1;
    if (w === q) score = 1000;
    else if (w.startsWith(q)) score = 500 - (w.length - q.length);
    else if (w.includes(q)) score = 250 - w.indexOf(q);
    else if (q.length >= 3) {
      const dist = levenshteinDistance(q, w);
      const maxAllowed = q.length <= 5 ? 1 : 2;
      if (dist <= maxAllowed) {
        score = 150 - dist * 40;
      }
    }

    if (score > 0) {
      const boost = source === "saved" ? 20 : source === "recent" ? 10 : 0;
      const existing = candidates.get(w);
      if (!existing || score + boost > existing.score) {
        candidates.set(w, { source, score: score + boost });
      }
    }
  };

  for (const w of pools.saved) consider(w, "saved");
  for (const w of pools.recent) consider(w, "recent");
  for (const w of pools.cached) consider(w, "cached");

  return Array.from(candidates.entries())
    .sort((a, b) => b[1].score - a[1].score)
    .slice(0, limit)
    .map(([word, info]) => ({ word, source: info.source }));
}

export async function fetchAutocompleteSuggestions(
  query: string,
  pools: { saved: string[]; recent: string[]; cached: string[] },
  offlineMode = false,
  signal?: AbortSignal
): Promise<{ suggestions: AutocompleteSuggestion[]; networkUnavailable: boolean }> {
  const q = query.toLowerCase().trim();
  if (!q) return { suggestions: [], networkUnavailable: false };

  const local = getLocalFuzzySuggestions(q, pools, 5);
  const savedSet = new Set(pools.saved.map((w) => w.toLowerCase()));

  const isOffline = offlineMode || (typeof navigator !== "undefined" && !navigator.onLine);
  if (isOffline) {
    return { suggestions: local, networkUnavailable: false };
  }

  try {
    const res = await fetch(
      `https://api.datamuse.com/sug?s=${encodeURIComponent(q)}&max=8`,
      { signal }
    );
    if (!res.ok) {
      return { suggestions: local, networkUnavailable: true };
    }
    const data: Array<{ word: string; score?: number }> = await res.json();
    const remoteWords = data
      .map((d) => d.word?.toLowerCase().trim())
      .filter((w): w is string => Boolean(w) && /^[a-z\s'-]+$/.test(w));

    const merged = new Map<string, AutocompleteSuggestion>();
    for (const item of local) {
      merged.set(item.word, item);
    }
    for (const w of remoteWords) {
      if (!merged.has(w)) {
        merged.set(w, {
          word: w,
          source: savedSet.has(w) ? "saved" : "datamuse",
        });
      }
    }

    return {
      suggestions: Array.from(merged.values()).slice(0, 8),
      networkUnavailable: false,
    };
  } catch (err) {
    if ((err as { name?: string })?.name === "AbortError") {
      throw err;
    }
    return { suggestions: local, networkUnavailable: true };
  }
}
