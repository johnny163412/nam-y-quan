import { describe, expect, it } from 'vitest';
import { STORY_CASES } from '../../data/cases';
import { applyCaseResult } from '../caseProgress';
import { createDefaultProgress } from '../storage';
import { EvaluationResult, PatientCase, UserProgress } from '../../types/tcm';

const caseById = (id: string) => STORY_CASES.find((c) => c.id === id) as PatientCase;
const result = (totalScore: number): EvaluationResult =>
  ({
    totalScore,
    passed: totalScore >= 70,
    grade: totalScore >= 70 ? 'Đối Chứng Khỏi Bệnh' : 'Sai Lệch Y Lý',
    matchedFormulas: [],
    alerts: [],
    resultingVector: { exteriorInterior: 0, coldHeat: 0, deficiencyExcess: 0 },
    summaryFeedback: ''
  }) as unknown as EvaluationResult;
const stamp = (prev: UserProgress, id: string, score: number) => {
  const c = caseById(id);
  const slots = { quan: c.idealQuanHerb, than: null, ta: null, su: null };
  return applyCaseResult(prev, c, result(score), { slots, acupoints: [] });
};

describe('applyCaseResult (saved progress after a stamped case)', () => {
  it('two chapter-1 cures open chapter 2, build the streak, and pay the Song Án reward once', () => {
    let p = stamp(createDefaultProgress(), 'c1-phong-han', 90); // 25 Y Đức
    p = stamp(p, 'c1-phong-nhiet', 75); // 15 + streak 10 + Song Án Phát Sốt 40
    expect(p.unlockedChapter).toBe(2);
    expect(p.currentStreak).toBe(2);
    expect(p.yDucPoints).toBe(90);
    expect(p.songAnClearedIds).toEqual(['sa-phat-sot']);
    expect(p.dayCount).toBe(3);
    expect(p.caseLedger).toHaveLength(2);

    const again = stamp(p, 'c1-phong-han', 92); // Song Án already paid: 25 + streak 15
    expect(again.yDucPoints).toBe(130);
  });

  it('a failed case breaks the streak, still advances the day, and keeps the best score', () => {
    const won = stamp(createDefaultProgress(), 'c1-phong-han', 90);
    const lost = stamp(won, 'c1-phong-han', 40);
    expect(lost.currentStreak).toBe(0);
    expect(lost.yDucPoints).toBe(won.yDucPoints);
    expect(lost.dayCount).toBe(3);
    expect(lost.completedCases['c1-phong-han'].bestScore).toBe(90);
  });
});
