import React, { useState } from 'react';
import { useEscapeKey } from '../useEscapeKey';
import { STORY_CASES } from '../../data/cases';
import { CaseLedgerEntry, PatientCase, PendingFollowUp } from '../../types/tcm';
import { VillagerPortrait } from '../svg/VillagerPortrait';

interface VillageMapModalProps {
  completedCases: Record<string, { bestScore: number }>;
  caseLedger: CaseLedgerEntry[];
  pendingFollowUps: PendingFollowUp[];
  currentCaseId: string;
  onSelectCase: (patientCase: PatientCase) => void;
  onClose: () => void;
}

interface VillageLandmark {
  caseId: string;
  placeName: string;
  region: string;
  xPct: number;
  yPct: number;
}

const VILLAGE_LANDMARKS: VillageLandmark[] = [
  { caseId: 'c1-phong-han', placeName: 'Bến Đò Bình Giang', region: 'Bờ Sông Nam', xPct: 26, yPct: 75 },
  { caseId: 'c1-phong-nhiet', placeName: 'Chợ Quê Sáng', region: 'Khu Chợ Đông', xPct: 80, yPct: 68 },
  { caseId: 'c1-thuong-thuc-han', placeName: 'Quán Mỳ Bến Đò', region: 'Cổng Làng', xPct: 37, yPct: 63 },
  { caseId: 'c2-ty-vi-hu-han', placeName: 'Xóm Dệt Cửi', region: 'Trung Thôn', xPct: 46, yPct: 53 },
  { caseId: 'c2-can-khi-uat', placeName: 'Hiệu Lụa Cổ', region: 'Bên Cầu Đá', xPct: 57, yPct: 61 },
  { caseId: 'c2-tam-ty-luong-hu', placeName: 'Đình Làng Cổ', region: 'Trung Tâm', xPct: 66, yPct: 49 },
  { caseId: 'c2-tam-hoa-vuong', placeName: 'Trà Quán Cây Đa', region: 'Gốc Đa Cổ Thụ', xPct: 78, yPct: 42 },
  { caseId: 'c3-vai-gay-phong-han', placeName: 'Xưởng Mộc Bắc', region: 'Xóm Bắc', xPct: 45, yPct: 38 },
  { caseId: 'c3-thai-phu-khi-nghich', placeName: 'Ngõ Trúc Yên Bình', region: 'Rặng Tre Tây', xPct: 33, yPct: 48 },
  { caseId: 'c3-than-duong-hu-phong-thap', placeName: 'Triền Núi Nam Dược', region: 'Chân Núi Bắc', xPct: 77, yPct: 22 }
];

export const VillageMapModal: React.FC<VillageMapModalProps> = ({
  completedCases,
  caseLedger,
  pendingFollowUps,
  currentCaseId,
  onSelectCase,
  onClose
}) => {
  useEscapeKey(onClose);
  const [focusedId, setFocusedId] = useState<string>(
    VILLAGE_LANDMARKS.some((l) => l.caseId === currentCaseId) ? currentCaseId : VILLAGE_LANDMARKS[0].caseId
  );

  const litCount = VILLAGE_LANDMARKS.filter(
    (l) => (completedCases[l.caseId]?.bestScore ?? 0) >= 70
  ).length;

  const focusedLandmark =
    VILLAGE_LANDMARKS.find((l) => l.caseId === focusedId) ?? VILLAGE_LANDMARKS[0];
  const focusedCase = STORY_CASES.find((c) => c.id === focusedLandmark.caseId) ?? STORY_CASES[0];
  const focusedBest = completedCases[focusedCase.id]?.bestScore;
  const focusedCured = (focusedBest ?? 0) >= 70;
  const focusedFollowUp = pendingFollowUps.find((f) => f.caseId === focusedCase.id);
  const latestLetter = caseLedger.find((e) => e.caseId === focusedCase.id)?.followUpLetter;

  return (
    <div
      className="modal-backdrop clinic-dialog-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Bản Đồ Thủy Mặc Làng Bình Giang"
      onClick={onClose}
    >
      <div
        className="woodblock-sheet modal-scroll village-map-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="section-heading">
          <span>Bản Đồ Làng Bình Giang — Đã thắp sáng {litCount}/{VILLAGE_LANDMARKS.length} mái nhà</span>
          <button type="button" className="btn-secondary" onClick={onClose}>
            Đóng lại
          </button>
        </div>

        <div className="village-map-grid">
          {/* Interactive Ink-Wash Village Map Canvas */}
          <div className="village-map-stage">
            <img
              src="./art/scenes/village-map-binh-giang.webp"
              alt="Bản đồ thủy mặc Làng Bình Giang"
              className="village-map-bg"
            />
            <div className="village-map-parchment-wash" aria-hidden="true" />

            {/* Delicate ink river & path calligraphy overlay */}
            <div className="village-map-compass-stamp" aria-hidden="true">
              Bình Giang Thôn
            </div>

            {VILLAGE_LANDMARKS.map((lm) => {
              const pCase = STORY_CASES.find((c) => c.id === lm.caseId);
              if (!pCase) return null;
              const best = completedCases[lm.caseId]?.bestScore ?? 0;
              const cured = best >= 70;
              const hasFollowUp = pendingFollowUps.some((f) => f.caseId === lm.caseId);
              const isFocused = focusedLandmark.caseId === lm.caseId;

              return (
                <button
                  key={lm.caseId}
                  type="button"
                  className={`village-house-pin ${cured ? 'is-lit' : 'is-unlit'} ${
                    hasFollowUp ? 'has-followup' : ''
                  } ${isFocused ? 'is-focused' : ''}`}
                  style={{ left: `${lm.xPct}%`, top: `${lm.yPct}%` }}
                  onClick={() => setFocusedId(lm.caseId)}
                  title={`${lm.placeName} — ${pCase.patientName}`}
                  aria-label={lm.placeName}
                  aria-pressed={isFocused}
                >
                  <span className="house-lantern-dot" aria-hidden="true" />
                  <span className="house-pin-label">{lm.placeName}</span>
                </button>
              );
            })}
          </div>

          {/* Selected Household Detail Scroll */}
          <aside className="village-house-detail wood-parchment-panel">
            <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '10px' }}>
              <VillagerPortrait
                patientCase={focusedCase}
                size="compact"
                mood={focusedCured ? 'recovered' : 'sick'}
              />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#7C4D21', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  {focusedLandmark.region} · Chương {focusedCase.chapter}
                </div>
                <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.12rem', fontWeight: 700, color: 'var(--ink-primary)' }}>
                  {focusedLandmark.placeName}
                </div>
                <div style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
                  {focusedCase.patientName} ({focusedCase.age} tuổi — {focusedCase.patientRole})
                </div>
              </div>
            </div>

            <div className="village-status-row">
              {focusedCured ? (
                <span className="tag-badge" style={{ background: '#23574C', color: '#F2FBF6' }}>
                  Mái nhà ấm đèn · Cao nhất {focusedBest}/100đ
                </span>
              ) : (
                <span className="tag-badge" style={{ background: '#6B4616', color: '#FFF5E0' }}>
                  Chưa chữa khỏi · Đang mong thầy thuốc
                </span>
              )}
              {focusedFollowUp && (
                <span className="tag-badge" style={{ background: '#9E261C', color: '#FFF3E6' }}>
                  Cần Tái Khám
                </span>
              )}
            </div>

            <p style={{ margin: '10px 0', fontSize: '0.9rem', lineHeight: 1.48 }}>
              <strong>Bệnh án:</strong> {focusedCase.title} — “{focusedCase.chiefComplaint}”
            </p>

            {latestLetter && (
              <blockquote className="follow-up-letter" style={{ margin: '8px 0 12px', fontSize: '0.86rem' }}>
                <span className="letter-stamp">Tin Gia Chủ Gửi Về</span>
                <p style={{ margin: '5px 0 0' }}>{latestLetter}</p>
              </blockquote>
            )}

            <button
              type="button"
              className="btn-cinnabar"
              style={{ width: '100%' }}
              onClick={() => {
                onSelectCase(focusedCase);
                onClose();
              }}
            >
              {focusedCured ? 'Mời gia chủ sang Tiền Đường khám lại →' : 'Đón ca này vào Tiền Đường →'}
            </button>
          </aside>
        </div>
      </div>
    </div>
  );
};
