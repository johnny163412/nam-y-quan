import React from 'react';
import { ELEMENT_CYCLE_ORDER, ELEMENT_SHORT } from '../engine/tcmEngine';
import { DiagnosisChoice, EightPrinciplesVector, ElementKey } from '../types/tcm';

interface EightPrinciplesCompassProps {
  initialVector: EightPrinciplesVector;
  previewVector: EightPrinciplesVector;
  balanceScore: number;
  diagnosis: DiagnosisChoice;
  onChangeDiagnosis: (next: DiagnosisChoice, axis?: keyof DiagnosisChoice) => void;
  showTreatmentProjection: boolean;
}

function toPercent(value: number): number {
  return Math.max(4, Math.min(96, ((value + 100) / 200) * 100));
}

const ELEMENT_ANGLES: Record<ElementKey, number> = {
  moc: 0,
  hoa: 72,
  tho: 144,
  kim: 216,
  thuy: 288
};

export const ELEMENT_FULL: Record<ElementKey, string> = {
  moc: 'Mộc (Can)',
  hoa: 'Hỏa (Tâm)',
  tho: 'Thổ (Tỳ)',
  kim: 'Kim (Phế)',
  thuy: 'Thủy (Thận)'
};

export const EightPrinciplesCompass: React.FC<EightPrinciplesCompassProps> = ({
  initialVector,
  previewVector,
  balanceScore,
  diagnosis,
  onChangeDiagnosis,
  showTreatmentProjection
}) => {
  const axes = [
    {
      label: 'Biểu ↔ Lý',
      init: initialVector.exteriorInterior,
      prev: previewVector.exteriorInterior
    },
    {
      label: 'Hàn ↔ Nhiệt',
      init: initialVector.coldHeat,
      prev: previewVector.coldHeat
    },
    {
      label: 'Hư ↔ Thực',
      init: initialVector.deficiencyExcess,
      prev: previewVector.deficiencyExcess
    }
  ];

  const outerDialDeg =
    -ELEMENT_ANGLES[diagnosis.primaryElement] + (diagnosis.location === 'bieu' ? -10 : 10);
  const initNeedleDeg = Math.max(-72, Math.min(72, (initialVector.coldHeat / 100) * 70));
  const previewNeedleDeg = showTreatmentProjection
    ? Math.max(-72, Math.min(72, (previewVector.coldHeat / 100) * 70))
    : initNeedleDeg;
  const isBalanced = showTreatmentProjection && balanceScore >= 75;

  return (
    <div className="compass-box dial-centric-box">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', gap: '8px', flexWrap: 'wrap' }}>
        <strong style={{ fontFamily: 'var(--font-serif)', fontSize: '0.98rem' }}>
          La Bàn Đồng Bát Quái — Biện Chứng
        </strong>
        {showTreatmentProjection && (
          <span
            className="tag-badge"
            style={{
              background: isBalanced ? '#23574C' : '#6B4616',
              color: '#FFF5E0',
              borderColor: 'var(--gold-trim)'
            }}
          >
            Quân bình: {balanceScore}%
          </span>
        )}
      </div>

      {/* Interactive Ring of 5 Elements around Hand-Painted Rotating Bronze Bát Quái Compass */}
      <div className="dial-orbit-wrap">
        <div className={`brass-dial-shell ${isBalanced ? 'is-harmonized' : ''}`}>
          <div className="batquai-watercolor-dial-stage" aria-hidden="true">
            <img
              src="./art/tools/batquai-compass-dial.webp"
              alt=""
              className="batquai-watercolor-dial-img"
              style={{ transform: `rotate(${outerDialDeg}deg)` }}
            />
            <svg viewBox="0 0 132 132" className="batquai-needles-overlay">
              <g style={{ transformOrigin: '66px 66px', transform: `rotate(${initNeedleDeg}deg)`, transition: 'transform 360ms ease' }}>
                <polygon points="66,26 69.5,66 62.5,66" fill="#C93B32" stroke="#2D120C" strokeWidth="0.9" opacity="0.92" />
              </g>
              <g style={{ transformOrigin: '66px 66px', transform: `rotate(${previewNeedleDeg}deg)`, transition: 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)' }}>
                <polygon points="66,22 69,66 63,66" fill={isBalanced ? '#74DFC4' : '#F3CC7A'} stroke="#2D1B0C" strokeWidth="0.9" />
              </g>
              <circle cx="66" cy="66" r="5.5" fill="#F8E7BF" stroke="#5A3918" strokeWidth="1.4" />
            </svg>
          </div>
          <div className="brass-dial-caption">
            {diagnosis.nature === 'han' ? 'Hàn' : 'Nhiệt'} · {ELEMENT_FULL[diagnosis.primaryElement]}
          </div>
        </div>

        {/* 3 Slim Axis Bars */}
        <div style={{ flex: 1, minWidth: '170px' }}>
          {axes.map((ax) => (
            <div className="axis-row" key={ax.label}>
              <div className="axis-labels">
                <span>{ax.label.split(' ↔ ')[0]}</span>
                <span>{ax.label.split(' ↔ ')[1]}</span>
              </div>
              <div className="axis-track" aria-label={ax.label}>
                <div className="axis-center-line" />
                <div className="axis-marker-initial" style={{ left: `${toPercent(ax.init)}%` }} />
                {showTreatmentProjection && (
                  <div className="axis-marker-preview" style={{ left: `${toPercent(ax.prev)}%` }} />
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Round Brass Toggles & 5 Element Petals (Zero Boxes) */}
      <div className="compass-knobs-row" role="group" aria-label="Chốt Bát Cương">
        <div className="brass-pair-toggle">
          <button
            type="button"
            className={`knob-half ${diagnosis.location === 'bieu' ? 'active' : ''}`}
            onClick={() => onChangeDiagnosis({ ...diagnosis, location: 'bieu' }, 'location')}
          >
            Biểu chứng
          </button>
          <button
            type="button"
            className={`knob-half ${diagnosis.location === 'ly' ? 'active' : ''}`}
            onClick={() => onChangeDiagnosis({ ...diagnosis, location: 'ly' }, 'location')}
          >
            Lý chứng
          </button>
        </div>

        <div className="brass-pair-toggle">
          <button
            type="button"
            className={`knob-half ${diagnosis.nature === 'han' ? 'active' : ''}`}
            onClick={() => onChangeDiagnosis({ ...diagnosis, nature: 'han' }, 'nature')}
          >
            Hàn chứng
          </button>
          <button
            type="button"
            className={`knob-half ${diagnosis.nature === 'nhiet' ? 'active' : ''}`}
            onClick={() => onChangeDiagnosis({ ...diagnosis, nature: 'nhiet' }, 'nature')}
          >
            Nhiệt chứng
          </button>
        </div>

        <div className="brass-pair-toggle">
          <button
            type="button"
            className={`knob-half ${diagnosis.state === 'hu' ? 'active' : ''}`}
            onClick={() => onChangeDiagnosis({ ...diagnosis, state: 'hu' }, 'state')}
          >
            Hư chứng
          </button>
          <button
            type="button"
            className={`knob-half ${diagnosis.state === 'thuc' ? 'active' : ''}`}
            onClick={() => onChangeDiagnosis({ ...diagnosis, state: 'thuc' }, 'state')}
          >
            Thực chứng
          </button>
        </div>
      </div>

      <div className="element-petals-row" role="group" aria-label="Tạng Phủ Trọng Tâm">
        {ELEMENT_CYCLE_ORDER.map((el) => (
          <button
            key={el}
            type="button"
            className={`element-petal-btn el-${el} ${diagnosis.primaryElement === el ? 'active' : ''}`}
            onClick={() => onChangeDiagnosis({ ...diagnosis, primaryElement: el }, 'primaryElement')}
            title={ELEMENT_FULL[el]}
          >
            {ELEMENT_SHORT[el]}
          </button>
        ))}
      </div>
    </div>
  );
};
