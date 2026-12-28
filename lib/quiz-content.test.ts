import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

interface Question {
  question: string;
  options: { label: string; description: string; correct?: boolean }[];
}

/** The array inside each `<Quiz questions={[…]} />`; brackets inside strings don't count. */
function quizzes(body: string): Question[] {
  const found: Question[] = [];
  for (const m of body.matchAll(/<Quiz\s+questions=\{/g)) {
    const from = body.indexOf('[', m.index);
    let depth = 0;
    let quote = '';
    for (let i = from; i < body.length; i++) {
      const c = body[i];
      if (quote) {
        if (c === '\\') i++;
        else if (c === quote) quote = '';
      } else if (c === '"' || c === "'" || c === '`') quote = c;
      else if (c === '[' || c === '{') depth++;
      else if ((c === ']' || c === '}') && --depth === 0) {
        found.push(...(runInNewContext(`(${body.slice(from, i + 1)})`) as Question[]));
        break;
      }
    }
  }
  return found;
}

const root = join(process.cwd(), 'content/docs');
const all = readdirSync(root, { recursive: true, encoding: 'utf8' })
  .filter((f) => f.endsWith('.mdx'))
  .flatMap((f) => quizzes(readFileSync(join(root, f), 'utf8')).map((q) => ({ page: f, ...q })));

/** How long the right label is, compared with the longest wrong one. */
const ratio = (q: Question) =>
  Math.max(...q.options.filter((o) => o.correct).map((o) => o.label.length)) /
  Math.max(...q.options.filter((o) => !o.correct).map((o) => o.label.length));

describe('quiz content', () => {
  it('has one right answer, different labels and an explanation for each option', () => {
    expect(all.length).toBeGreaterThan(1000);
    for (const q of all) {
      const where = `${q.page}: ${q.question}`;
      expect(q.options.filter((o) => o.correct), where).toHaveLength(1);
      expect(new Set(q.options.map((o) => o.label)).size, where).toBe(q.options.length);
      expect(q.options.every((o) => o.description), where).toBe(true);
    }
  });

  it('does not give the answer away by its length', () => {
    expect(all.filter((q) => ratio(q) > 1.1).length / all.length).toBeLessThan(1 / 3);
    // Very short answers ("since", "BigDecimal") can't be balanced, so they are not checked.
    const far = all.filter((q) => ratio(q) > 1.5 && q.options.some((o) => o.label.length > 20));
    expect(far.map((q) => `${q.page}: ${q.question}`)).toEqual([]);
  });
});
