import { SONG_AN_PAIRS } from '../data/cases';
import { CaseLedgerEntry, CustomFormula, DecoctionChoice, EvaluationResult, PatientCase, PrescriptionSlots, SlotPaoZhi, UserProgress } from '../types/tcm';
import { computeRank, recordMistakes } from './examEngine';
import { planFollowUp } from './followUp';

export interface CaseMeta {
  slots: PrescriptionSlots;
  acupoints: string[];
  decoction?: DecoctionChoice;
}

export const GIA_TRUYEN_CURES = 3;
const MAX_CUSTOM_FORMULAS = 8;

const herbKey = (slots: PrescriptionSlots) =>
  Object.values(slots).filter(Boolean).sort().join('+');

/** Saves the current herbs under a name; the same herb set is renamed, not duplicated. Newest first, capped. */
export function saveCustomFormula(
  list: CustomFormula[],
  name: string,
  slots: PrescriptionSlots,
  paoZhi: SlotPaoZhi = {},
  weights: Record<string, number> = {}
): CustomFormula[] {
  const key = herbKey(slots);
  const same = list.find((f) => herbKey(f.slots) === key);
  // only the weighings of the herbs actually in the slots
  const kept = Object.fromEntries(Object.entries(weights).filter(([k]) => slots[k.split(':')[0] as keyof PrescriptionSlots] === k.split(':')[1]));
  const saved: CustomFormula = { id: same?.id ?? `tu-lap-${Date.now()}`, name, slots: { ...slots }, paoZhi: { ...paoZhi }, weights: kept, cures: same?.cures ?? 0 };
  return [saved, ...list.filter((f) => f !== same)].slice(0, MAX_CUSTOM_FORMULAS);
}

/** The saved progress after a stamped case: chapters, streak, Y Đức, Song Án, ledger, tái khám. Pure. */
export function applyCaseResult(
  prev: UserProgress,
  patientCase: PatientCase,
  result: EvaluationResult,
  meta?: CaseMeta
): UserProgress {
  const next: UserProgress = {
    ...prev,
    completedCases: { ...prev.completedCases },
    proceduralCleared: prev.proceduralCleared
  };

  if (meta?.slots) {
    next.mistakes = recordMistakes(prev.mistakes ?? [], patientCase, result, meta.slots);
  }

  if (patientCase.crisis) {
    next.crisesAttended = (prev.crisesAttended ?? 0) + 1;
    next.curesSinceCrisis = 0;
    const plaque = patientCase.crisis.plaque;
    if (result.passed && !(prev.hoanhPhi ?? []).includes(plaque)) {
      next.hoanhPhi = [...(prev.hoanhPhi ?? []), plaque];
    }
  } else if (result.passed) {
    next.curesSinceCrisis = (prev.curesSinceCrisis ?? 0) + 1;
  }

  if (patientCase.isDaily) {
    const key = patientCase.id.replace(/^daily-/, '');
    if (!prev.dailyResults?.[key]) {
      next.dailyResults = {
        ...prev.dailyResults,
        [key]: { score: result.totalScore, grade: result.grade, passed: result.passed }
      };
    }
  }

  if (patientCase.isProcedural) {
    if (result.passed) next.proceduralCleared += 1;
  } else if (!patientCase.followUpOf) {
    const existing = next.completedCases[patientCase.id];
    if (!existing || result.totalScore > existing.bestScore) {
      next.completedCases[patientCase.id] = {
        bestScore: result.totalScore,
        grade: result.grade
      };
    }
  }

  // Unlock next chapter when at least 2 cases in current unlocked chapter pass
  const currentChapterPassed = Object.keys(next.completedCases).filter((id) => {
    const isCh1 = id.startsWith('c1-');
    const isCh2 = id.startsWith('c2-');
    return (
      next.completedCases[id].bestScore >= 70 &&
      ((next.unlockedChapter === 1 && isCh1) || (next.unlockedChapter === 2 && isCh2))
    );
  }).length;

  if (next.unlockedChapter === 1 && currentChapterPassed >= 2) {
    next.unlockedChapter = 2;
  } else if (next.unlockedChapter === 2 && currentChapterPassed >= 2) {
    next.unlockedChapter = 3;
  }

  if (result.matchedFormulas.length > 0) {
    const formulaSet = new Set(next.discoveredFormulas ?? []);
    result.matchedFormulas.forEach((f) => formulaSet.add(f.id));
    next.discoveredFormulas = Array.from(formulaSet);
  }

  if (meta?.slots && result.passed && prev.customFormulas?.length) {
    const key = herbKey(meta.slots);
    next.customFormulas = prev.customFormulas.map((f) => (herbKey(f.slots) === key ? { ...f, cures: f.cures + 1 } : f));
  }

  if (meta) {
    const usedFresh = (meta.decoction?.usedFreshHerbs ?? []).filter((id) =>
      Object.values(meta.slots).includes(id)
    );
    if (usedFresh.length > 0 && prev.freshHerbIds) {
      next.freshHerbIds = prev.freshHerbIds.filter((id) => !usedFresh.includes(id));
    }

    if (result.passed) {
      const nextStreak = (prev.currentStreak ?? 0) + 1;
      next.currentStreak = nextStreak;
      const streakBonus = nextStreak >= 2 ? Math.min(15, nextStreak * 5) : 0;
      let earned = (result.totalScore >= 88 ? 25 : 15) + streakBonus;

      const existingSongAn = new Set(prev.songAnClearedIds ?? []);
      for (const pair of SONG_AN_PAIRS) {
        if (existingSongAn.has(pair.id)) continue;
        const aOk = (next.completedCases[pair.caseAId]?.bestScore ?? 0) >= 70;
        const bOk = (next.completedCases[pair.caseBId]?.bestScore ?? 0) >= 70;
        if (aOk && bOk) {
          existingSongAn.add(pair.id);
          earned += pair.rewardYDuc;
        }
      }
      next.songAnClearedIds = Array.from(existingSongAn);
      next.yDucPoints = (prev.yDucPoints ?? 0) + earned;
    } else {
      next.currentStreak = 0;
    }
    next.dayCount = (prev.dayCount ?? 1) + 1;

    const ledgerEntry: CaseLedgerEntry = {
      id: `${patientCase.id}-${Date.now()}`,
      caseId: patientCase.id,
      patientName: patientCase.patientName,
      caseTitle: patientCase.title,
      totalScore: result.totalScore,
      grade: result.grade,
      passed: result.passed,
      slots: { ...meta.slots },
      paoZhi: meta.decoction?.paoZhi ? { ...meta.decoction.paoZhi } : undefined,
      acupoints: [...meta.acupoints],
      moxaEnabled: Boolean(meta.decoction?.moxaEnabled),
      followUpLetter: result.followUpLetter ?? result.summaryFeedback,
      timestamp: Date.now()
    };
    next.caseLedger = [ledgerEntry, ...(next.caseLedger ?? [])].slice(0, 50);
  }

  if (!patientCase.isProcedural) {
    const storyId = patientCase.followUpOf ?? patientCase.id;
    const followUp = planFollowUp(patientCase, result, prev.dayCount ?? 1);
    next.pendingFollowUps = [
      ...(prev.pendingFollowUps ?? []).filter((f) => f.caseId !== storyId),
      ...(followUp ? [followUp] : [])
    ];
  }

  next.rank = computeRank(next);
  return next;
}
