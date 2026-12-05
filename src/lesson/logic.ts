/**
 * Lesson rules shared with the website (ITALIA-STUDENT/src/components/Exercises.tsx, Roleplay.tsx and
 * pages/LessonPage.tsx). Kept free of React so they can be unit-tested; they must give the same results.
 */

/** Seeded shuffle: the same order as the website for the same exercise. */
export function shuffled<T>(list: T[], seed: string): T[] {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    h = (h * 1103515245 + 12345) | 0;
    const j = Math.abs(h) % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Word order: compare without punctuation, case or extra spaces. */
export const normalizeSentence = (s: string) => s.toLowerCase().replace(/[.,!?;:¿¡"«»]/g, '').replace(/\s+/g, ' ').trim();

/** The answer's words, shuffled like the website, never already in the right order. */
export function wordTokens(answer: string, seed: string) {
  const words = answer.split(/\s+/).filter(Boolean).map((w, i) => ({ id: i, w }));
  let s = shuffled(words, seed);
  if (s.map(x => x.w).join(' ') === answer && s.length > 1) s = [...s.slice(1), s[0]];
  return s;
}

/** Score of a practice: percent of exercises right on the first try. */
export const scorePercent = (correct: number, total: number) => Math.round((correct / Math.max(1, total)) * 100);

/** Pass mark the API uses: 60% for a test, 50% for a lesson. */
export const passMark = (kind: string) => (kind === 'Exam' ? 60 : 50);

// ── Role-play answers ──

export type Reply = { italian: string; english: string };

export const normalizeReply = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

/** Share of the reply's words that the learner wrote (0–1). Small slips are fine. */
export function similarity(said: string, target: string) {
  const a = normalizeReply(said).split(' ').filter(Boolean);
  const b = normalizeReply(target).split(' ').filter(Boolean);
  if (b.length === 0) return 0;
  const pool = [...a];
  let hit = 0;
  for (const word of b) {
    const i = pool.findIndex(p => p === word || (word.length > 3 && (p.startsWith(word.slice(0, -1)) || word.startsWith(p.slice(0, -1)))));
    if (i >= 0) {
      hit++;
      pool.splice(i, 1);
    }
  }
  return hit / b.length;
}

/** The suggested reply the learner meant, if at least 60% of its words are there. */
export function bestMatch(said: string, replies: Reply[]) {
  let best: { reply: Reply; score: number } | null = null;
  for (const r of replies) {
    const score = similarity(said, r.italian);
    if (!best || score > best.score) best = { reply: r, score };
  }
  return best && best.score >= 0.6 ? best.reply : null;
}
