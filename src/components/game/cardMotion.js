/**
 * 手牌進場：從側面（-90°）轉到正面。卡牌只有正面，轉角超過 90° 時看到的是鏡像的牌面。
 * 減少動態時只淡入。
 * @param {boolean} reduceMotion - 使用者是否偏好減少動態
 * @returns {{ initial: object, animate: object, transition: object }}
 */
export function cardEnter(reduceMotion) {
  if (reduceMotion) {
    return { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.2 } };
  }
  return {
    initial: { rotateY: -90, opacity: 0 },
    animate: { rotateY: 0, opacity: 1 },
    transition: { type: 'spring', bounce: 0, duration: 0.4 },
  };
}
