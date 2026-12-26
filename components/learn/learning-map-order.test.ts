import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compareRank, isSeparator, metaGroup, metaRank, orderPages, type LearningPageLike } from './learning-map-order';
import { groupItems, summaryLabel } from './learning-map-groups';

interface TestPage extends LearningPageLike {
  url: string;
}

function page(slugs: string[], level: LearningPageLike['data']['level']): TestPage {
  return {
    slugs,
    url: `/docs/${slugs.join('/')}/`,
    data: { title: slugs[slugs.length - 1], level },
  };
}

function metaPages(dir: string): string[] {
  return JSON.parse(fs.readFileSync(`content/docs/${dir}/meta.json`, 'utf8')).pages;
}

describe('learning map ordering', () => {
  it('ranks a page by its index in meta.json at every folder level', () => {
    expect(metaRank(['english', 'g1', 'word-order'])).toEqual([4, 0]);
    expect(metaRank(['english', 'g3', 'tense-review'])).toEqual([6, 11]);
  });

  it('compares rank vectors lexicographically and sorts unlisted pages last', () => {
    expect(compareRank([3, 0], [3, 1])).toBeLessThan(0);
    expect(compareRank([3, 0], [4, 0])).toBeLessThan(0);
    expect(compareRank([Number.MAX_SAFE_INTEGER], [0])).toBeGreaterThan(0);
  });

  it('orders a section with subfolders by the sidebar order, not by level', () => {
    const groups = ['g1', 'g2', 'g3'];
    const pages: TestPage[] = [];
    for (const group of groups) {
      for (const slug of metaPages(`english/${group}`)) {
        // Deliberately invert the levels: sidebar order must still win.
        pages.push(page(['english', group, slug], group === 'g3' ? 'beginner' : 'advanced'));
      }
    }
    pages.push(page(['english', 'top-20-mistakes'], 'advanced'));
    pages.push(page(['english', 'placement-check'], 'advanced'));

    const ordered = orderPages([...pages].reverse()).map((p) => p.slugs.join('/'));

    expect(ordered).toEqual([
      'english/placement-check',
      'english/top-20-mistakes',
      ...groups.flatMap((group) =>
        metaPages(`english/${group}`).map((slug) => `english/${group}/${slug}`),
      ),
    ]);
  });

  it('keeps a flat section in beginner -> advanced order', () => {
    const pages = [
      page(['no-such-section', 'advanced-note'], 'advanced'),
      page(['no-such-section', 'beginner-note'], 'beginner'),
      page(['no-such-section', 'intermediate-note'], 'intermediate'),
    ];

    expect(orderPages(pages).map((p) => p.slugs[1])).toEqual([
      'beginner-note',
      'intermediate-note',
      'advanced-note',
    ]);
  });

  it('reads the sidebar group a page sits under', () => {
    expect(metaGroup(['architecture', 'layered'])).toBe('Architecture styles');
    expect(metaGroup(['architecture', 'design-a-payment-system'])).toBe('System design');
    expect(metaGroup(['architecture', 'index'])).toBeNull();
    expect(metaGroup(['english', 'g1', 'word-order'])).toBeNull();
  });

  it('orders a grouped flat section by the sidebar order, not by level', () => {
    const slugs = metaPages('architecture').filter((entry) => !isSeparator(entry) && entry !== 'index');
    const pages = slugs.map((slug, i) => page(['architecture', slug], i % 2 ? 'beginner' : 'advanced'));
    expect(orderPages([...pages].reverse()).map((p) => p.slugs[1])).toEqual(slugs);
  });

  it('lists every page of a grouped section exactly once', () => {
    for (const section of ['architecture', 'security', 'design', 'career', 'spring', 'banking']) {
      const entries = metaPages(section).filter((entry) => !isSeparator(entry));
      expect(new Set(entries).size).toBe(entries.length);
      for (const entry of entries) {
        expect(fs.existsSync(`content/docs/${section}/${entry}.mdx`)).toBe(true);
      }
    }
  });

  it('splits items into consecutive groups with continuous numbering', () => {
    const items = [{ group: 'A' }, { group: 'A' }, { group: 'B' }, { group: 'C' }, { group: 'C' }];
    const groups = groupItems(items);
    expect(groups.map((g) => [g.label, g.start, g.items.length])).toEqual([
      ['A', 0, 2],
      ['B', 2, 1],
      ['C', 3, 2],
    ]);
    expect(summaryLabel(items, groups)).toBe('5 pages · 3 groups');
    const flat = [{}, {}];
    expect(summaryLabel(flat, groupItems(flat))).toBe('2 pages · beginner to advanced');
  });
});
