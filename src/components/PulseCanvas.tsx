import React, { useEffect, useRef, useState } from 'react';
import { apothecaryAudio } from '../engine/audio';
import { PulseFingerZone, PulseProfile } from '../types/tcm';
import { GlossaryText } from './GlossaryText';

interface PulseCanvasProps {
  pulse: PulseProfile;
  onDepthInspected?: (depth: 'phu' | 'tram') => void;
  onFingerInspected?: (zone: PulseFingerZone, finding: string) => void;
  hideName?: boolean;
}

/** Coordinates calibrated directly onto the three healer fingertips resting on the wrist in `./art/tools/pulse-pillow.webp` */
const FINGER_ZONES: {
  id: PulseFingerZone;
  title: string;
  organ: string;
  leftPct: number;
  topPct: number;
}[] = [
  { id: 'thon', title: 'Thốn', organ: 'Tâm/Phế', leftPct: 48.5, topPct: 58.0 },
  { id: 'quan', title: 'Quan', organ: 'Can/Tỳ', leftPct: 44.2, topPct: 60.5 },
  { id: 'xich', title: 'Xích', organ: 'Thận', leftPct: 39.8, topPct: 62.0 }
];

export const PulseCanvas: React.FC<PulseCanvasProps> = ({
  pulse,
  onDepthInspected,
  onFingerInspected,
  hideName = false
}) => {
  const [depth, setDepth] = useState<'phu' | 'tram'>('phu');
  const [activeFinger, setActiveFinger] = useState<PulseFingerZone>('quan');
  const [audioPulseOn, setAudioPulseOn] = useState(false);
  // press-and-hold on the wrist: a light touch reads Phù, holding on ~0.8s sinks to Trầm
  const [pressing, setPressing] = useState(false);
  const deepenTimer = useRef<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // Kết / Đại / Xúc pulses drop a beat now and then
  const intermittent = /Kết|Đại|Xúc/.test(pulse.name);

  const fingerMultiplier = pulse.zoneNotes?.[activeFinger]?.strengthMultiplier ?? 1;
  const baseStrength = depth === 'phu' ? pulse.phuStrength : pulse.tramStrength;
  const activeStrength = Math.max(0.2, Math.min(1.15, baseStrength * fingerMultiplier));

  const switchDepth = (next: 'phu' | 'tram') => {
    setDepth(next);
    onDepthInspected?.(next);
  };

  const startPress = () => {
    setPressing(true);
    switchDepth('phu');
    if (deepenTimer.current) window.clearTimeout(deepenTimer.current);
    deepenTimer.current = window.setTimeout(() => switchDepth('tram'), 800);
    // release wherever the finger lifts: a small slip off the wrist (or the drawer scrolling under it) must not drop the pulse
    window.addEventListener('pointerup', endPress, { once: true });
    window.addEventListener('pointercancel', endPress, { once: true });
  };
  function endPress() {
    window.removeEventListener('pointerup', endPress);
    window.removeEventListener('pointercancel', endPress);
    if (deepenTimer.current) window.clearTimeout(deepenTimer.current);
    deepenTimer.current = null;
    setPressing(false);
  }
  useEffect(() => () => {
    if (deepenTimer.current) window.clearTimeout(deepenTimer.current);
  }, []);

  const switchFinger = (zone: PulseFingerZone) => {
    setActiveFinger(zone);
    const note = pulse.zoneNotes?.[zone];
    if (note && onFingerInspected) {
      onFingerInspected(zone, `${note.label}: ${note.finding}`);
    }
    apothecaryAudio.playHeartbeat(activeStrength, pulse.waveStyle);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const start = performance.now();
    let lastBeatIdx = -1;

    const sampleWave = (phase: number, strength: number, h: number) => {
      let wave = 0;
      if (phase < 0.18) {
        const p = phase / 0.18;
        wave = Math.sin(p * Math.PI);
        if (pulse.waveStyle === 'tight' || pulse.waveStyle === 'wiry') {
          wave = Math.pow(wave, 0.55);
        } else if (pulse.waveStyle === 'slippery') {
          wave = Math.sin(p * Math.PI) * 1.06;
        }
      } else if (phase < 0.34) {
        const d = (phase - 0.18) / 0.16;
        wave = Math.sin(d * Math.PI) * (pulse.waveStyle === 'thready' ? 0.18 : 0.34);
      }
      return h * 0.58 - wave * (h * 0.36 * strength);
    };

    const render = (now: number) => {
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      const cssW = Math.max(280, Math.round(canvas.clientWidth || 480));
      const cssH = Math.max(116, Math.round(canvas.clientHeight || 124));
      const targetW = Math.round(cssW * dpr);
      const targetH = Math.round(cssH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const elapsed = (now - start) / 1000;
      const w = cssW;
      const h = cssH;
      const midY = Math.round(h * 0.62) + 0.5;

      ctx.clearRect(0, 0, w, h);

      // Aged Dó parchment scroll gradient with warm inner vignette
      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, '#F0E3C6');
      bgGrad.addColorStop(0.55, '#E7D5B0');
      bgGrad.addColorStop(1, '#D8C094');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Inner woodblock double border hairline
      ctx.strokeStyle = 'rgba(92, 58, 28, 0.32)';
      ctx.lineWidth = 1;
      ctx.strokeRect(3.5, 3.5, w - 7, h - 7);

      // Crisp 0.5px-aligned sepia vertical silk guide lines & gilded baseline
      ctx.strokeStyle = 'rgba(72, 46, 24, 0.12)';
      ctx.lineWidth = 1;
      for (let x = 28; x < w; x += 28) {
        const px = Math.round(x) + 0.5;
        ctx.beginPath();
        ctx.moveTo(px, 4);
        ctx.lineTo(px, h - 4);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(130, 86, 36, 0.34)';
      ctx.beginPath();
      ctx.moveTo(4, midY);
      ctx.lineTo(w - 4, midY);
      ctx.stroke();

      const activeIdx = activeFinger === 'thon' ? 0 : activeFinger === 'quan' ? 1 : 2;
      if (!hideName) {
        ctx.fillStyle = depth === 'phu' ? 'rgba(166, 38, 32, 0.08)' : 'rgba(35, 87, 76, 0.09)';
        ctx.fillRect((w / 3) * activeIdx + 4, 4, w / 3 - 4, h - 8);
      }

      const zoneNames = ['Thốn · Tâm/Phế', 'Quan · Can/Tỳ', 'Xích · Thận'];
      ctx.font = '600 12px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.textBaseline = 'top';
      zoneNames.forEach((label, idx) => {
        const zx = Math.round((w / 3) * idx) + 10;
        ctx.fillStyle = !hideName && idx === activeIdx ? (depth === 'phu' ? '#8E231D' : '#1E5247') : '#59422C';
        ctx.fillText(label, zx, 9);
        if (idx > 0) {
          const divX = Math.round((w / 3) * idx) + 0.5;
          ctx.strokeStyle = 'rgba(140, 92, 32, 0.42)';
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(divX, 7);
          ctx.lineTo(divX, h - 7);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      });

      const freq = pulse.bpm / 60;
      const beatIndex = Math.floor(elapsed * freq);
      if ((audioPulseOn || pressing) && beatIndex !== lastBeatIdx) {
        lastBeatIdx = beatIndex;
        if (!(intermittent && beatIndex % 7 === 6)) {
          apothecaryAudio.playHeartbeat(activeStrength, pulse.waveStyle);
          if (pressing) navigator.vibrate?.(depth === 'tram' ? 22 : 12);
        }
      }

      const waveScaleX = Math.max(120, w * 0.34);

      // Soft calligraphy ink echo wash stroke
      ctx.strokeStyle = depth === 'phu' ? 'rgba(166, 38, 32, 0.22)' : 'rgba(35, 87, 76, 0.22)';
      ctx.lineWidth = 4.6 + activeStrength * 1.8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let x = 6; x <= w - 6; x += 1.5) {
        const phase = ((elapsed * freq - x / waveScaleX) % 1 + 1) % 1;
        const y = sampleWave(phase, activeStrength, h);
        if (x === 6) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Primary razor-sharp Retina brush-ink stroke
      ctx.strokeStyle = depth === 'phu' ? '#9C1F18' : '#1A4E43';
      ctx.lineWidth = 1.9 + activeStrength * 1.15;
      ctx.beginPath();
      for (let x = 6; x <= w - 6; x += 1) {
        const phase = ((elapsed * freq - x / waveScaleX) % 1 + 1) % 1;
        const y = sampleWave(phase, activeStrength, h);
        if (x === 6) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Active pulse cinnabar/jade bead surfing along the active zone
      const beadX = !hideName ? w * ((activeIdx + 0.5) / 3) : w * 0.5;
      const beadPhase = ((elapsed * freq - beadX / waveScaleX) % 1 + 1) % 1;
      const beadY = sampleWave(beadPhase, activeStrength, h);
      ctx.fillStyle = depth === 'phu' ? 'rgba(199, 50, 40, 0.28)' : 'rgba(38, 110, 94, 0.28)';
      ctx.beginPath();
      ctx.arc(beadX, beadY, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = depth === 'phu' ? '#C73228' : '#236B5B';
      ctx.beginPath();
      ctx.arc(beadX, beadY, 3.8, 0, Math.PI * 2);
      ctx.fill();

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [pulse, depth, activeFinger, activeStrength, audioPulseOn, pressing, intermittent, hideName]);

  const activeZoneNote = pulse.zoneNotes?.[activeFinger];

  return (
    <div>
      {!hideName && (
        <div className="pulse-wrist-stage">
          <div
            className={`pulse-wrist-backdrop ${pressing ? `is-pressing depth-${depth}` : ''}`}
            onPointerDown={startPress}
            onContextMenu={(e) => e.preventDefault()}
          >
            <img
              src="./art/tools/pulse-pillow.webp"
              alt="Thầy thuốc đặt ba ngón Thốn Quan Xích bắt mạch trên gối gấm bên ngọn đèn dầu"
              className="pulse-pillow-art-pure"
            />
            <span className="pulse-press-hint" aria-hidden="true">
              {pressing ? (depth === 'tram' ? 'Trầm thủ — ấn sâu' : 'Phù thủ — giữ thêm để ấn sâu') : 'Giữ ngón trên cổ tay để bắt mạch'}
            </span>
            <div className="pulse-hotspots-layer" role="group" aria-label="Ba bộ Thốn Quan Xích trên cổ tay">
              {FINGER_ZONES.map((fz) => {
                const isAct = activeFinger === fz.id;
                return (
                  <button
                    key={fz.id}
                    type="button"
                    className={`pulse-finger-hotspot ${isAct ? 'is-active' : ''} depth-${depth} zone-${fz.id}`}
                    style={{ left: `${fz.leftPct}%`, top: `${fz.topPct}%` }}
                    onClick={() => switchFinger(fz.id)}
                    aria-pressed={isAct}
                    title={`Bộ ${fz.title} (${fz.organ})`}
                  >
                    {isAct && (
                      <>
                        <span
                          className={`hotspot-ripple-ring ${pressing ? 'is-pressing-ring' : ''}`}
                          style={{ animationDuration: `${Math.max(0.45, 60 / pulse.bpm)}s` }}
                          aria-hidden="true"
                        />
                        <span
                          className={`hotspot-ripple-ring is-secondary ${pressing ? 'is-pressing-ring' : ''}`}
                          style={{
                            animationDuration: `${Math.max(0.45, 60 / pulse.bpm)}s`,
                            animationDelay: `${Math.max(0.18, 24 / pulse.bpm)}s`
                          }}
                          aria-hidden="true"
                        />
                      </>
                    )}
                    <span className="hotspot-dot" />
                    <span className="hotspot-pill">{fz.title}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="wrist-controls-strip">
            <div className="brass-pair-toggle">
              <button
                type="button"
                className={`knob-half ${depth === 'phu' ? 'active' : ''}`}
                onClick={() => switchDepth('phu')}
              >
                Phù thủ (Ấn nhẹ)
              </button>
              <button
                type="button"
                className={`knob-half ${depth === 'tram' ? 'active' : ''}`}
                onClick={() => switchDepth('tram')}
              >
                Trầm thủ (Ấn sâu)
              </button>
            </div>
            <button
              type="button"
              className={`wooden-token-btn ${audioPulseOn ? 'active' : ''}`}
              onClick={() => setAudioPulseOn((v) => !v)}
            >
              {audioPulseOn ? 'Đang nghe nhịp mạch' : 'Nghe nhịp mạch'}
            </button>
          </div>
        </div>
      )}

      {hideName && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', marginBottom: '8px' }}>
          <button type="button" className={`toggle-pill ${depth === 'phu' ? 'active' : ''}`} onClick={() => switchDepth('phu')}>
            Phù thủ (Nông)
          </button>
          <button type="button" className={`toggle-pill ${depth === 'tram' ? 'active' : ''}`} onClick={() => switchDepth('tram')}>
            Trầm thủ (Sâu)
          </button>
        </div>
      )}

      <canvas
        ref={canvasRef}
        className="pulse-wave-canvas-hidpi"
        style={{
          width: '100%',
          height: '124px',
          border: '2px solid #5A3E28',
          borderRadius: '4px',
          display: 'block'
        }}
      />

      <div style={{ marginTop: '8px', fontSize: '0.86rem' }}>
        {!hideName && (
          <div style={{ fontWeight: 700, color: '#221B15' }}>
            <GlossaryText text={`${pulse.name} (${pulse.bpm} nhịp/phút)`} />
          </div>
        )}
        <div style={{ color: '#5A4B3C', marginTop: '2px' }}>
          <GlossaryText
            text={depth === 'phu' ? `Cảm nhận Phù thủ: ${pulse.phuFinding}` : `Cảm nhận Trầm thủ: ${pulse.tramFinding}`}
          />
        </div>
        {!hideName && activeZoneNote && (
          <div className="pulse-zone-readout">
            <strong>{activeZoneNote.label}:</strong> <GlossaryText text={activeZoneNote.finding} />
          </div>
        )}
      </div>
    </div>
  );
};
