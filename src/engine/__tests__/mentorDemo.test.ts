import { describe, expect, it } from 'vitest';
import { STORY_CASES } from '../../data/cases';
import { mentorDemo } from '../mentorDemo';

describe('Thầy làm mẫu (first-case demonstration)', () => {
  const first = STORY_CASES[0];

  it('step 1 asks a truthful key question of this case and names its Bát Cương', () => {
    const d = mentorDemo(first, 1);
    const q = first.inquiries.find((x) => x.id === d.askId);
    expect(q).toBeDefined();
    expect(q!.unreliable).toBeUndefined();
    expect(d.say).toContain('Biểu · Hàn · Thực');
  });

  it('every step says something for every story case, naming the Quân at step 2', () => {
    for (const c of STORY_CASES) {
      for (const step of [1, 2, 3, 4] as const) expect(mentorDemo(c, step).say.length).toBeGreaterThan(20);
    }
    expect(mentorDemo(first, 2).say).toContain('Tía tô');
  });
});
