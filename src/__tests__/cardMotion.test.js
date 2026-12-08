import { describe, expect, it } from 'vitest';
import { cardEnter } from '../components/game/cardMotion';

describe('cardEnter', () => {
  it('進場轉角不超過 90°，不會露出鏡像牌面', () => {
    const { initial, animate } = cardEnter(false);
    expect(Math.abs(initial.rotateY)).toBeLessThanOrEqual(90);
    expect(animate.rotateY).toBe(0);
    expect(animate.opacity).toBe(1);
  });

  it('減少動態時不旋轉，只淡入', () => {
    const { initial, animate } = cardEnter(true);
    expect(initial.rotateY).toBeUndefined();
    expect(animate.rotateY).toBeUndefined();
    expect(initial.opacity).toBe(0);
    expect(animate.opacity).toBe(1);
  });
});
