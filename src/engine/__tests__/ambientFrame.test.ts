import { describe, expect, it } from 'vitest';
import { stepScale } from '../../components/ambientFrame';

describe('ambient loop step scale', () => {
  it('advances one 60 fps step per frame on desktop and two at 30 fps', () => {
    expect(stepScale(1000 / 60)).toBeCloseTo(1);
    expect(stepScale(1000 / 30)).toBeCloseTo(2);
    expect(stepScale(1000 / 144)).toBeCloseTo(60 / 144); // fast monitors take smaller steps, not faster motion
  });

  it('never jumps more than 4 steps after a stall', () => {
    expect(stepScale(5000)).toBe(4);
  });
});
