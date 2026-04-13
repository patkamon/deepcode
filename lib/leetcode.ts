import type { AssignmentProblem } from "@/models/Assignment";

const DEFAULT_BASE =
  process.env.LEETCODE_API_BASE_URL ?? "https://leetcode-api-pied.vercel.app";

export type Difficulty = "easy" | "medium" | "hard";

const API_LEVEL: Record<Difficulty, string> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
};

type FilterProblem = {
  title: string;
  title_slug?: string;
  url: string;
  difficulty: string;
  /** LeetCode premium / subscription-only */
  paid_only?: boolean;
};

type FilterResponse = {
  total: number;
  limit: number;
  skip: number;
  problems: FilterProblem[];
};

const listCache = new Map<
  Difficulty,
  { problems: AssignmentProblem[]; expiresAt: number }
>();

const CACHE_MS = 60 * 60 * 1000;

function baseUrl(): string {
  return DEFAULT_BASE.replace(/\/$/, "");
}

export function normalizeDifficulty(raw: string): Difficulty {
  const s = raw.trim().toLowerCase();
  if (s === "easy" || s === "medium" || s === "hard") return s;
  throw new Error(`Invalid difficulty: ${raw}`);
}

function isFreeFilterProblem(p: FilterProblem): boolean {
  return p.paid_only !== true;
}

export function toProblemPayload(p: {
  title: string;
  title_slug?: string;
  url: string;
  difficulty: string;
}): AssignmentProblem {
  const slug =
    "title_slug" in p && p.title_slug
      ? p.title_slug
      : slugFromUrl(p.url);
  return {
    title: p.title,
    slug,
    difficulty: normalizeDifficulty(p.difficulty),
    url: p.url,
  };
}

function slugFromUrl(url: string): string {
  try {
    const path = new URL(url).pathname.replace(/\/$/, "");
    const seg = path.split("/").filter(Boolean).pop();
    return seg ?? "";
  } catch {
    return "";
  }
}

async function fetchJson<T>(path: string): Promise<T> {
  const res = await fetch(`${baseUrl()}${path}`, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`LeetCode API ${path} failed: ${res.status}`);
  }
  return res.json() as Promise<T>;
}

/** Weighted pick: default easy 50%, medium 40%, hard 10%. */
export function pickDifficulty(
  weights: Partial<Record<Difficulty, number>> = {}
): Difficulty {
  const e = weights.easy ?? 0.5;
  const m = weights.medium ?? 0.4;
  const h = weights.hard ?? 0.1;
  const sum = e + m + h;
  if (sum <= 0) return "easy";
  const r = Math.random() * sum;
  if (r < e) return "easy";
  if (r < e + m) return "medium";
  return "hard";
}

/**
 * Paginated `/problems/filter` — only **non-premium** (`paid_only` not true), cached ~1h.
 */
export async function getFreeProblemsByDifficulty(
  difficulty: Difficulty
): Promise<AssignmentProblem[]> {
  const now = Date.now();
  const hit = listCache.get(difficulty);
  if (hit && hit.expiresAt > now) {
    return hit.problems;
  }

  const level = API_LEVEL[difficulty];
  const aggregated: AssignmentProblem[] = [];
  let skip = 0;
  const limit = 100;

  for (;;) {
    const data = await fetchJson<FilterResponse>(
      `/problems/filter?difficulty=${encodeURIComponent(level)}&limit=${limit}&skip=${skip}`
    );
    for (const p of data.problems) {
      if (!isFreeFilterProblem(p)) continue;
      try {
        aggregated.push(toProblemPayload(p));
      } catch {
        /* skip malformed row */
      }
    }
    if (data.problems.length < limit || skip + data.problems.length >= data.total) {
      break;
    }
    skip += limit;
  }

  listCache.set(difficulty, {
    problems: aggregated,
    expiresAt: now + CACHE_MS,
  });
  return aggregated;
}

/** Random **free** problem for difficulty (never LeetCode Premium-only). */
export async function fetchRandomProblem(
  difficulty: Difficulty
): Promise<AssignmentProblem> {
  const list = await getFreeProblemsByDifficulty(difficulty);
  if (list.length === 0) {
    throw new Error(
      "No free problems available for this difficulty (try again later)"
    );
  }
  return list[Math.floor(Math.random() * list.length)]!;
}

/** Resolve manual assignment by slug; rejects LeetCode Premium problems. */
export async function fetchProblemBySlug(
  slug: string
): Promise<AssignmentProblem> {
  const clean = slug.trim().replace(/^\/+|\/+$/g, "");
  if (!clean) {
    throw new Error("Slug is required");
  }
  const raw = await fetchJson<Record<string, unknown>>(
    `/problem/${encodeURIComponent(clean)}`
  );
  const paid =
    raw.isPaidOnly === true ||
    raw.isPaidOnly === "true" ||
    raw.paid_only === true;
  if (paid) {
    throw new Error(
      "This problem requires LeetCode Premium. Pick a free problem instead."
    );
  }
  const url = String(raw.url ?? "");
  if (!url) {
    throw new Error("Problem response missing url");
  }
  const title = String(raw.title ?? clean);
  const diffRaw = String(raw.difficulty ?? "Easy");
  return {
    title,
    slug: slugFromUrl(url) || clean,
    difficulty: normalizeDifficulty(diffRaw),
    url,
  };
}
