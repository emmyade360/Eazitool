import { describe, expect, it } from 'vitest';
import { shareCard, shareCards } from './share-cards';
import { CATEGORIES, getLiveTools } from './tools/registry';

describe('share cards', () => {
  it('has one image for the homepage, every section and every live tool', () => {
    const keys = shareCards().map((card) => card.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain('home');
    for (const category of CATEGORIES) expect(keys).toContain(category.hubHref.slice(1));
    for (const tool of getLiveTools()) expect(keys).toContain(tool.id);
  });

  it('finds a card by key and nothing for an unknown key', () => {
    expect(shareCard('pdf-merge')?.title).toBe('Merge PDF');
    expect(shareCard('nope')).toBeUndefined();
  });
});
