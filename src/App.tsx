import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { useEscapeKey } from './components/useEscapeKey';
import { CURES_PER_CRISIS } from './engine/crisis';
import { AchievementCabinetModal } from './components/AchievementCabinetModal';
import { AchievementToast } from './components/AchievementToast';
import { ClinicDesk } from './components/ClinicDesk';
import { HeaderPlaque, MainTab } from './components/HeaderPlaque';
import { TitleGateScreen } from './components/TitleGateScreen';
import { InkBrushDefs } from './components/svg/InkBrushDefs';
import {
  ACHIEVEMENTS,
  computeUnlockedAchievements,
  HonorSealAchievement
} from './data/achievements';
import { apothecaryAudio } from './engine/audio';
import { computeRank } from './engine/examEngine';
import { applyCaseResult, CaseMeta, GIA_TRUYEN_CURES, saveCustomFormula } from './engine/caseProgress';
import { createDefaultProgress, loadProgress, saveProgress } from './engine/storage';
import { EvaluationResult, PatientCase, UserProgress } from './types/tcm';

// overlay modes load on first open to keep the first paint light
const TangThuCac = lazy(() => import('./components/TangThuCac').then((m) => ({ default: m.TangThuCac })));
const KhaoThiYMieu = lazy(() => import('./components/KhaoThiYMieu').then((m) => ({ default: m.KhaoThiYMieu })));
const TuDoanTheChat = lazy(() => import('./components/TuDoanTheChat').then((m) => ({ default: m.TuDoanTheChat })));

export const App: React.FC = () => {
  const [progress, setProgress] = useState<UserProgress>(() => loadProgress());
  const [activeTab, setActiveTab] = useState<MainTab>('clinic');
  useEscapeKey(() => setActiveTab('clinic'), activeTab !== 'clinic');
  const [codexHerbId, setCodexHerbId] = useState<string | null>(null);
  const [enteredClinic, setEnteredClinic] = useState<boolean>(false);
  const [showAchievementsModal, setShowAchievementsModal] = useState<boolean>(false);
  const [toastAchievement, setToastAchievement] = useState<HonorSealAchievement | null>(null);
  const unlockedIds = computeUnlockedAchievements(progress);
  const prevUnlockedRef = useRef<Set<string>>(new Set(unlockedIds));
  const toastTimerRef = useRef<number | null>(null);
  const [toastKicker, setToastKicker] = useState<string | undefined>(undefined);
  const showToast = (a: HonorSealAchievement, kicker?: string) => {
    setToastAchievement(a);
    setToastKicker(kicker);
    apothecaryAudio.playAchievementSeal();
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastAchievement(null), 5000);
  };
  const giaTruyenIds = (p: UserProgress) =>
    (p.customFormulas ?? []).filter((f) => f.cures >= GIA_TRUYEN_CURES).map((f) => f.id);
  const prevGiaTruyenRef = useRef<Set<string>>(new Set(giaTruyenIds(progress)));

  useEffect(() => {
    apothecaryAudio.setEnabled(progress.soundEnabled);
    apothecaryAudio.setVolumes(progress.sfxVolume ?? 0.8, progress.musicVolume ?? 0.65);
    saveProgress(progress);
  }, [progress]);

  // Rebuilding the ambient bed is costly: only when music is switched or the clinic opens, not on every save.
  useEffect(() => {
    if (enteredClinic) apothecaryAudio.setAmbientEnabled(Boolean(progress.ambientEnabled));
  }, [progress.ambientEnabled, enteredClinic]);

  useEffect(() => {
    const newlyUnlocked = unlockedIds.filter((id) => !prevUnlockedRef.current.has(id));
    if (newlyUnlocked.length > 0) {
      newlyUnlocked.forEach((id) => prevUnlockedRef.current.add(id));
      const found = ACHIEVEMENTS.find((a) => a.id === newlyUnlocked[0]) ?? null;
      if (found) showToast(found);
      setProgress((prev) => ({
        ...prev,
        unlockedAchievements: unlockedIds
      }));
    }
  }, [unlockedIds.join(',')]);

  // A self-made formula that just reached its 3rd cure becomes gia truyền.
  useEffect(() => {
    const fresh = (progress.customFormulas ?? []).find(
      (f) => f.cures >= GIA_TRUYEN_CURES && !prevGiaTruyenRef.current.has(f.id)
    );
    giaTruyenIds(progress).forEach((id) => prevGiaTruyenRef.current.add(id));
    if (!fresh) return;
    apothecaryAudio.playSealStamp();
    showToast(
      {
        id: fresh.id,
        sealText: 'Gia Truyền',
        title: fresh.name,
        description: `Đã chữa khỏi ${fresh.cures} bệnh nhân. Phương này nay thành bài thuốc gia truyền của Tuệ Tâm Đường.`,
        tier: 'jade',
        check: () => true
      },
      'Phương Tự Lập Thành Gia Truyền'
    );
  }, [progress.customFormulas]);

  const handleCaseEvaluated = (
    patientCase: PatientCase,
    result: EvaluationResult,
    meta?: CaseMeta
  ) => {
    setProgress((prev) => applyCaseResult(prev, patientCase, result, meta));
  };

  const handleRecordExamAnswer = (targetKey: string, isCorrect: boolean) => {
    setProgress((prev) => {
      const current = prev.mastery[targetKey] ?? { seen: 0, correct: 0 };
      const next: UserProgress = {
        ...prev,
        mastery: {
          ...prev.mastery,
          [targetKey]: {
            seen: current.seen + 1,
            correct: current.correct + (isCorrect ? 1 : 0),
            lastMissedAt: isCorrect ? undefined : Date.now()
          }
        }
      };

      next.rank = computeRank(next);
      return next;
    });
  };

  const handlePassExamChapter = (chapter: 1 | 2 | 3) => {
    setProgress((prev) => {
      const passedSet = new Set(prev.examPassedChapters);
      passedSet.add(chapter);
      const nextChapter =
        chapter === 1 && prev.unlockedChapter < 2
          ? 2
          : chapter === 2 && prev.unlockedChapter < 3
          ? 3
          : prev.unlockedChapter;

      const next: UserProgress = {
        ...prev,
        examPassedChapters: Array.from(passedSet),
        unlockedChapter: nextChapter as 1 | 2 | 3
      };

      next.rank = computeRank(next);
      return next;
    });
  };

  return (
    <div className="app-shell spatial-shell">
      <InkBrushDefs />
      {!enteredClinic && (
        <TitleGateScreen
          progress={progress}
          unlockedAchievementCount={unlockedIds.length}
          onEnterClinic={(withMusic) => {
            setEnteredClinic(true);
            setProgress((prev) => ({ ...prev, ambientEnabled: withMusic }));
            apothecaryAudio.setAmbientEnabled(withMusic);
            apothecaryAudio.playCurtainBell();
          }}
        />
      )}
      <AchievementToast
        achievement={toastAchievement}
        kicker={toastKicker}
        onDismiss={() => setToastAchievement(null)}
      />
      <HeaderPlaque
        activeTab={activeTab}
        onSelectTab={(tab) => {
          apothecaryAudio.playPageTurn();
          setActiveTab(tab);
        }}
        progress={progress}
        unlockedAchievementCount={unlockedIds.length}
        totalAchievementCount={ACHIEVEMENTS.length}
        onOpenAchievements={() => {
          apothecaryAudio.playPageTurn();
          setShowAchievementsModal(true);
        }}
        onToggleSound={() =>
          setProgress((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
        }
        onToggleAmbient={() =>
          setProgress((prev) => ({ ...prev, ambientEnabled: !prev.ambientEnabled }))
        }
        onChangeVolumes={(sfxVolume, musicVolume) =>
          setProgress((prev) => ({ ...prev, sfxVolume, musicVolume }))
        }
        onImportProgress={(imported) => setProgress(imported)}
        onResetProgress={() => setProgress(createDefaultProgress())}
      />
      {showAchievementsModal && (
        <AchievementCabinetModal
          progress={progress}
          unlockedIds={unlockedIds}
          onClose={() => setShowAchievementsModal(false)}
        />
      )}

      <main className="main-stage spatial-main-stage">
        <ClinicDesk
          completedCases={progress.completedCases}
          caseLedger={progress.caseLedger ?? []}
          yDucPoints={progress.yDucPoints ?? 0}
          dayCount={progress.dayCount ?? 1}
          pendingFollowUps={progress.pendingFollowUps ?? []}
          songAnClearedIds={progress.songAnClearedIds ?? []}
          discoveredFormulas={progress.discoveredFormulas ?? []}
          customFormulas={progress.customFormulas ?? []}
          onSaveCustomFormula={(name, slots, paoZhi, weights) =>
            setProgress((prev) => ({ ...prev, customFormulas: saveCustomFormula(prev.customFormulas ?? [], name, slots, paoZhi, weights) }))
          }
          freshHerbIds={progress.freshHerbIds ?? []}
          gardenGrowth={progress.gardenGrowth ?? {}}
          mentorDismissed={Boolean(progress.mentorDismissed)}
          dailyResults={progress.dailyResults ?? {}}
          signature={progress.signature}
          crisisDue={(progress.curesSinceCrisis ?? 0) >= CURES_PER_CRISIS}
          crisesAttended={progress.crisesAttended ?? 0}
          hoanhPhi={progress.hoanhPhi ?? []}
          onSaveSignature={(dataUrl) =>
            setProgress((prev) => ({ ...prev, signature: dataUrl ?? undefined }))
          }
          onDismissMentor={() =>
            setProgress((prev) => ({ ...prev, mentorDismissed: true }))
          }
          onWaterGardenPlot={(herbId) => {
            apothecaryAudio.playWaterPour();
            setProgress((prev) => {
              const cur = prev.gardenGrowth?.[herbId] ?? 1;
              return {
                ...prev,
                gardenGrowth: {
                  ...(prev.gardenGrowth ?? {}),
                  [herbId]: Math.min(3, cur + 1)
                }
              };
            });
          }}
          onHarvestGardenPlot={(herbId) => {
            apothecaryAudio.playHerbDrop();
            setProgress((prev) => {
              const existing = prev.freshHerbIds ?? [];
              return {
                ...prev,
                freshHerbIds: existing.includes(herbId) ? existing : [...existing, herbId],
                gardenGrowth: {
                  ...(prev.gardenGrowth ?? {}),
                  [herbId]: 0
                }
              };
            });
          }}
          onCaseEvaluated={handleCaseEvaluated}
          onOpenCodexHerb={(herbId) => {
            setCodexHerbId(herbId);
            setActiveTab('codex');
          }}
        />

        {/* Ancient Scroll Overlays for Tàng Thư Các / Khảo Thí Y Miếu / Đoán Thể Chất */}
        {activeTab !== 'clinic' && (
          <div
            className="spatial-scroll-overlay-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Cuộn giấy phụ Y Quán"
            onClick={() => setActiveTab('clinic')}
          >
            <div
              className="spatial-scroll-overlay-sheet"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="spatial-overlay-bar">
                <strong>
                  {activeTab === 'codex'
                    ? 'Tàng Thư Các — Bản Thảo & Cổ Phương'
                    : activeTab === 'exam'
                    ? 'Khảo Thí Y Miếu'
                    : 'Đoán Thể Chất Dưỡng Sinh'}
                </strong>
                <button
                  type="button"
                  className="btn-cinnabar"
                  style={{ padding: '5px 12px', fontSize: '0.8rem' }}
                  onClick={() => {
                    apothecaryAudio.playPageTurn();
                    setActiveTab('clinic');
                  }}
                >
                  ← Quay lại Bàn Khám
                </button>
              </div>

              <div className="spatial-overlay-body">
                <Suspense fallback={<p className="spatial-overlay-loading">Đang mở quyển…</p>}>
                {activeTab === 'codex' && (
                  <TangThuCac
                    herbNotes={progress.herbNotes}
                    initialHerbId={codexHerbId}
                    discoveredFormulas={progress.discoveredFormulas ?? []}
                    customFormulas={progress.customFormulas ?? []}
                    onSaveHerbNote={(herbId, note) =>
                      setProgress((prev) => ({
                        ...prev,
                        herbNotes: { ...prev.herbNotes, [herbId]: note }
                      }))
                    }
                  />
                )}

                {activeTab === 'exam' && (
                  <KhaoThiYMieu
                    progress={progress}
                    onRecordAnswer={handleRecordExamAnswer}
                    onPassExamChapter={handlePassExamChapter}
                  />
                )}

                {activeTab === 'constitution' && (
                  <TuDoanTheChat
                    savedConstitution={progress.savedConstitution}
                    onSaveConstitution={(id) =>
                      setProgress((prev) => ({ ...prev, savedConstitution: id }))
                    }
                    onOpenCodexHerb={(herbId) => {
                      setCodexHerbId(herbId);
                      setActiveTab('codex');
                    }}
                  />
                )}
                </Suspense>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default App;
