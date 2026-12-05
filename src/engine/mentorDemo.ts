import { HERB_MAP } from '../data/herbs';
import { DosingAdvice, FireType, PatientCase } from '../types/tcm';
import { getRecommendedDecoction } from './tcmEngine';

const FIRE: Record<FireType, string> = { 'vu-hoa': 'Vũ hỏa', 'van-vu': 'Văn Vũ hỏa', 'van-hoa': 'Văn hỏa' };
const DOSING: Record<DosingAdvice, string> = {
  'nong-dap-chan': 'uống nóng rồi đắp chăn',
  'am-thoang-gio': 'uống ấm nơi thoáng gió',
  'am-duong-tang': 'uống ấm sau bữa ăn'
};

/** Thầy làm mẫu on the first case: what the master says at each guide step, and the question he asks for you at step 1. */
export function mentorDemo(c: PatientCase, step: 1 | 2 | 3 | 4): { say: string; askId?: string } {
  const t = c.targetDiagnosis;
  if (step === 1) {
    const q = c.inquiries.find((x) => !x.unreliable) ?? c.inquiries[0];
    const chain = `${t.location === 'bieu' ? 'Biểu' : 'Lý'} · ${t.nature === 'han' ? 'Hàn' : 'Nhiệt'} · ${t.state === 'hu' ? 'Hư' : 'Thực'}`;
    return {
      askId: q.id,
      say: `Ta hỏi trước: "${q.question}" → ${q.clueTag}. Con soi lưỡi sẽ thấy: ${c.tongue.summary} Bắt mạch: ${c.pulse.name}. Ba chứng cùng chỉ về ${chain}, con chốt Bát Cương như thế rồi ấn Sổ Biện Chứng.`
    };
  }
  if (step === 2) {
    return { say: `Bốc theo chứng: ${c.clinicalExplanation} Nhớ cân vị Quân ${HERB_MAP[c.idealQuanHerb]?.name ?? ''} đủ 4 tiền.` };
  }
  const rec = getRecommendedDecoction(c);
  if (step === 3) return { say: `Sắc ${FIRE[rec.fire]}: ${rec.rationale}` };
  return { say: `Dặn bệnh nhân ${DOSING[rec.dosing]}, rồi dập ấn Chu Sa giao thuốc.` };
}
