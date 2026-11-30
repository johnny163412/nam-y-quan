import React, { useEffect, useRef } from 'react';
import { ambientLoop } from '../ambientFrame';
import { useOnScreen } from '../useOnScreen';
import { PatientCase } from '../../types/tcm';
import { AntiqueIcon, AntiqueIconName } from './AntiqueIcons';

export type ExamToolType = 'vong' | 'van' | 'van-hoi' | 'thiet';

interface VillagerPortraitProps {
  patientCase: PatientCase;
  size?: 'compact' | 'stage';
  mood?: 'sick' | 'recovered';
  activeExamTool?: ExamToolType | null;
  coughing?: boolean;
  /** Tiền Đường stage: the person lifted out of the painting (no frame), sitting behind the desk. */
  cutout?: boolean;
}

const EXAM_TOOL_META: Record<ExamToolType, { icon: AntiqueIconName; label: string }> = {
  vong: { icon: 'mirror', label: 'Đang soi Thiệt chẩn' },
  van: { icon: 'ear-wave', label: 'Đang nghe thanh âm' },
  'van-hoi': { icon: 'bamboo-slips', label: 'Đang rút thẻ vấn' },
  thiet: { icon: 'pulse-pillow', label: 'Đang bắt mạch' }
};

const PORTRAIT_IMAGES: Record<string, string> = {
  'c1-phong-han': './art/patients/c1-phong-han.webp',
  'c1-phong-nhiet': './art/patients/c1-phong-nhiet.webp',
  'c1-thuong-thuc-han': './art/patients/c1-thuong-thuc-han.webp',
  'c2-ty-vi-hu-han': './art/patients/c2-ty-vi-hu-han.webp',
  'c2-can-khi-uat': './art/patients/c2-can-khi-uat.webp',
  'c2-tam-ty-luong-hu': './art/patients/c2-tam-ty-luong-hu.webp',
  'c2-tam-hoa-vuong': './art/patients/c2-tam-hoa-vuong.webp',
  'c3-vai-gay-phong-han': './art/patients/c3-vai-gay-phong-han.webp',
  'c3-thai-phu-khi-nghich': './art/patients/c3-thai-phu-khi-nghich.webp',
  'c3-than-duong-hu-phong-thap': './art/patients/c3-than-duong-hu-phong-thap.webp'
};

function resolvePortraitSrc(patientCase: PatientCase): string {
  // a tái khám visit keeps the same person's face
  const portraitKey = patientCase.followUpOf ?? patientCase.id;
  if (PORTRAIT_IMAGES[portraitKey]) {
    return PORTRAIT_IMAGES[portraitKey];
  }
  if (patientCase.id.startsWith('proc-phong-han')) return PORTRAIT_IMAGES['c1-phong-han'];
  if (patientCase.id.startsWith('proc-phong-nhiet')) return PORTRAIT_IMAGES['c1-phong-nhiet'];
  if (patientCase.id.startsWith('proc-ty-hu')) return PORTRAIT_IMAGES['c2-ty-vi-hu-han'];
  if (patientCase.id.startsWith('proc-tam-hoa')) return PORTRAIT_IMAGES['c2-tam-hoa-vuong'];
  if (patientCase.id.startsWith('proc-kinh-lac-vai-gay')) return PORTRAIT_IMAGES['c3-vai-gay-phong-han'];
  return PORTRAIT_IMAGES['c1-thuong-thuc-han'];
}

export const VillagerPortrait: React.FC<VillagerPortraitProps> = ({
  patientCase,
  size = 'compact',
  mood = 'sick',
  activeExamTool = null,
  coughing = false,
  cutout = false
}) => {
  const framedSrc = resolvePortraitSrc(patientCase);
  const portraitSrc = cutout ? framedSrc.replace(/\.webp$/, '-cutout.webp') : framedSrc;
  const coldHeat = patientCase.initialVector.coldHeat;
  const conditionClass =
    mood === 'recovered'
      ? 'aura-recovered'
      : coldHeat <= -45
      ? 'aura-chilled'
      : coldHeat >= 45
      ? 'aura-fever'
      : 'aura-calm';

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onScreen = useOnScreen(canvasRef);

  useEffect(() => {
    if (!onScreen) return; // room is off the track's visible window
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    type SymptomParticle = {
      x: number;
      y: number;
      vx: number;
      vy: number;
      r: number;
      life: number;
      maxLife: number;
      kind: 'mist' | 'sweat' | 'qi' | 'gold';
    };
    const parts: SymptomParticle[] = [];
    let tick = 0;

    const spawn = () => {
      if (mood === 'recovered') {
        const isWarmWisp = Math.random() < 0.34;
        parts.push({
          x: w * (0.16 + Math.random() * 0.68),
          y: h * (0.58 + Math.random() * 0.32),
          vx: (Math.random() - 0.5) * 0.36,
          vy: -(0.42 + Math.random() * 0.62),
          r: isWarmWisp ? 5 + Math.random() * 6 : 1.5 + Math.random() * 2.1,
          life: 0,
          maxLife: isWarmWisp ? 78 + Math.random() * 34 : 62 + Math.random() * 36,
          kind: isWarmWisp ? 'qi' : 'gold'
        });
      } else if (coldHeat <= -35) {
        parts.push({
          x: w * 0.48 + (Math.random() - 0.5) * 14,
          y: h * 0.50,
          vx: 0.25 + Math.random() * 0.3,
          vy: -(0.22 + Math.random() * 0.28),
          r: 7 + Math.random() * 10,
          life: 0,
          maxLife: 72 + Math.random() * 30,
          kind: 'mist'
        });
      } else if (coldHeat >= 35) {
        parts.push({
          x: w * (Math.random() > 0.5 ? 0.38 : 0.62) + (Math.random() - 0.5) * 8,
          y: h * 0.34,
          vx: (Math.random() - 0.5) * 0.1,
          vy: 0.45 + Math.random() * 0.35,
          r: 1.5 + Math.random() * 1.1,
          life: 0,
          maxLife: 48 + Math.random() * 24,
          kind: 'sweat'
        });
      } else {
        parts.push({
          x: w * (0.3 + Math.random() * 0.4),
          y: h * 0.68,
          vx: (Math.random() - 0.5) * 0.22,
          vy: -(0.35 + Math.random() * 0.35),
          r: 1.8 + Math.random() * 2.0,
          life: 0,
          maxLife: 68 + Math.random() * 30,
          kind: 'qi'
        });
      }
    };

    const frame = (k: number) => {
      const prev = tick;
      tick += k;
      const every = (n: number) => Math.floor(tick / n) > Math.floor(prev / n);
      ctx.clearRect(0, 0, w, h);

      if (mood === 'recovered' && every(7) && parts.length < 18) spawn();
      else if (coldHeat <= -35 && every(20) && parts.length < 10) spawn();
      else if (coldHeat >= 35 && every(24) && parts.length < 8) spawn();
      else if (every(22) && parts.length < 10) spawn();

      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.life += k;
        if (p.life >= p.maxLife) {
          parts.splice(i, 1);
          continue;
        }
        const prog = p.life / p.maxLife;
        const alpha = prog < 0.25 ? prog / 0.25 : Math.max(0, 1 - (prog - 0.25) / 0.75);
        p.x += p.vx * k;
        p.y += p.vy * k;

        if (p.kind === 'mist') {
          p.r += 0.12 * k;
          const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.r);
          g.addColorStop(0, `rgba(240, 248, 255, ${alpha * 0.32})`);
          g.addColorStop(1, 'rgba(240, 248, 255, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'sweat') {
          ctx.fillStyle = `rgba(235, 248, 255, ${alpha * 0.78})`;
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, p.r * 0.75, p.r * 1.35, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'gold') {
          const g = ctx.createRadialGradient(p.x, p.y, 0.2, p.x, p.y, p.r * 2.1);
          g.addColorStop(0, `rgba(255, 240, 178, ${alpha * 0.95})`);
          g.addColorStop(0.5, `rgba(245, 198, 92, ${alpha * 0.58})`);
          g.addColorStop(1, 'rgba(245, 198, 92, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 2.1, 0, Math.PI * 2);
          ctx.fill();
        } else if (mood === 'recovered') {
          const g = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, p.r);
          g.addColorStop(0, `rgba(196, 238, 214, ${alpha * 0.28})`);
          g.addColorStop(1, 'rgba(196, 238, 214, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(224, 210, 184, ${alpha * 0.45})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    return ambientLoop(frame);
  }, [coldHeat, mood, patientCase.id, onScreen]);

  const toolBadge = activeExamTool ? EXAM_TOOL_META[activeExamTool] : null;

  return (
    <div
      className={`patient-avatar-silk ${size === 'stage' ? 'is-stage-portrait' : ''} ${cutout ? 'is-cutout' : ''} ${conditionClass} ${
        coughing ? 'is-coughing' : ''
      } ${mood === 'recovered' ? 'is-bowing-recovered' : 'is-sick-weary'}`}
      style={cutout ? ({ '--cutout': `url(${portraitSrc})` } as React.CSSProperties) : undefined}
      aria-hidden="true"
    >
      <img
        src={portraitSrc}
        alt={patientCase.patientName}
        className="patient-portrait-img portrait-breathe"
      />
      <canvas
        ref={canvasRef}
        width={140}
        height={160}
        className="portrait-symptom-canvas"
      />
      {!cutout && <div className="silk-frame-vignette" />}
      {size === 'stage' && toolBadge && (
        <div className="portrait-tool-callout">
          <AntiqueIcon name={toolBadge.icon} size={13} />
          <span>{toolBadge.label}</span>
        </div>
      )}
      {size === 'stage' && !toolBadge && patientCase.followUpOf && (
        <div className="portrait-tool-callout is-followup-badge">
          <AntiqueIcon name="scroll" size={12} />
          <span>Tái khám · Hồi âm</span>
        </div>
      )}
    </div>
  );
};
