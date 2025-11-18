import gsap from 'gsap';
import { CustomEase } from 'gsap/CustomEase';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { TextPlugin } from 'gsap/TextPlugin';

// 註冊 GSAP 插件
gsap.registerPlugin(CustomEase, ScrollTrigger, TextPlugin);

// 自定義緩動函數
CustomEase.create('cardBounce', 'M0,0 C0.68,-0.55 0.265,1.55 1,1');
CustomEase.create('smooth', 'M0,0 C0.25,0.1 0.25,1 1,1');

/**
 * 動畫工具類
 */
export const animations = {
  /**
   * 卡牌發牌動畫
   */
  dealCards: (cards, onComplete) => {
    const tl = gsap.timeline({ onComplete });

    cards.forEach((card, index) => {
      tl.from(card, {
        y: -window.innerHeight,
        x: window.innerWidth / 2,
        rotation: 720,
        scale: 0,
        duration: 0.8,
        ease: 'cardBounce',
      }, index * 0.15);

      tl.to(card, {
        y: 0,
        x: index * 150 - 300,
        rotation: index * 5 - 10,
        scale: 1,
        duration: 0.5,
      }, '-=0.3');
    });

    return tl;
  },

  /**
   * 卡牌出牌動畫
   */
  playCard: (card, targetPosition, onComplete) => {
    const tl = gsap.timeline({ onComplete });

    tl.to(card, {
      y: -50,
      scale: 1.2,
      duration: 0.3,
      ease: 'power2.out',
    })
    .to(card, {
      x: targetPosition.x,
      y: targetPosition.y,
      rotation: Math.random() * 30 - 15,
      scale: 1,
      duration: 0.5,
      ease: 'power2.inOut',
    })
    .to(card, {
      scale: 0.9,
      opacity: 0.8,
      duration: 0.2,
    });

    return tl;
  },

  /**
   * 洗牌動畫
   */
  shuffleDeck: (deck) => {
    const cards = gsap.utils.toArray(deck.children);
    const tl = gsap.timeline();

    // 分散卡牌
    tl.to(cards, {
      x: 'random(-200, 200)',
      y: 'random(-100, 100)',
      rotation: 'random(-45, 45)',
      duration: 0.5,
      stagger: 0.02,
      ease: 'power2.out',
    });

    // 收回卡牌
    tl.to(cards, {
      x: 0,
      y: (index) => index * -2,
      rotation: 0,
      duration: 0.5,
      stagger: 0.02,
      ease: 'power2.inOut',
    }, '+=0.2');

    return tl;
  },

  /**
   * 回合切換動畫
   */
  turnTransition: (playerElement, isYourTurn) => {
    const tl = gsap.timeline();

    if (isYourTurn) {
      // 你的回合 - 高亮效果
      tl.to(playerElement, {
        boxShadow: '0 0 50px rgba(225, 77, 127, 0.8)',
        scale: 1.05,
        duration: 0.5,
        ease: 'power2.out',
      })
      .to(playerElement, {
        boxShadow: '0 0 30px rgba(225, 77, 127, 0.6)',
        scale: 1.02,
        duration: 1,
        repeat: -1,
        yoyo: true,
        ease: 'power1.inOut',
      });
    } else {
      // 對手回合 - 移除高亮
      tl.to(playerElement, {
        boxShadow: 'none',
        scale: 1,
        duration: 0.3,
        ease: 'power2.out',
      });
    }

    return tl;
  },

  /**
   * 勝利動畫
   */
  victory: (container) => {
    const tl = gsap.timeline();

    // 創建煙花效果
    for (let i = 0; i < 20; i++) {
      const particle = document.createElement('div');
      particle.className = 'particle';
      particle.style.cssText = `
        position: absolute;
        width: 10px;
        height: 10px;
        background: linear-gradient(45deg, #e14d7f, #6B46C1);
        border-radius: 50%;
        left: 50%;
        top: 50%;
      `;
      container.appendChild(particle);

      tl.to(particle, {
        x: 'random(-300, 300)',
        y: 'random(-300, 300)',
        scale: 'random(0.5, 2)',
        opacity: 0,
        duration: 'random(1, 2)',
        ease: 'power2.out',
        onComplete: () => particle.remove(),
      }, 0);
    }

    // 勝利文字動畫
    const victoryText = document.createElement('div');
    victoryText.textContent = '勝利！';
    victoryText.className = 'victory-text';
    victoryText.style.cssText = `
      position: absolute;
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%);
      font-size: 5rem;
      font-family: var(--font-display);
      color: var(--color-royal-gold);
      text-shadow: 0 0 30px rgba(212, 165, 116, 0.8);
      z-index: 1000;
    `;
    container.appendChild(victoryText);

    tl.from(victoryText, {
      scale: 0,
      rotation: -180,
      duration: 1,
      ease: 'elastic.out(1, 0.5)',
    }, 0.3)
    .to(victoryText, {
      scale: 1.2,
      duration: 0.5,
      repeat: 1,
      yoyo: true,
      ease: 'power2.inOut',
    });

    return tl;
  },

  /**
   * 載入動畫
   */
  loading: (element) => {
    return gsap.to(element, {
      rotation: 360,
      duration: 1,
      repeat: -1,
      ease: 'none',
    });
  },

  /**
   * 頁面轉場動畫
   */
  pageTransition: (fromPage, toPage, onComplete) => {
    const tl = gsap.timeline({ onComplete });

    tl.to(fromPage, {
      opacity: 0,
      x: -100,
      duration: 0.5,
      ease: 'power2.inOut',
    })
    .from(toPage, {
      opacity: 0,
      x: 100,
      duration: 0.5,
      ease: 'power2.inOut',
    }, '-=0.2');

    return tl;
  },

  /**
   * 懸浮動畫
   */
  float: (element) => {
    return gsap.to(element, {
      y: -10,
      duration: 2,
      repeat: -1,
      yoyo: true,
      ease: 'power1.inOut',
    });
  },

  /**
   * 脈動動畫
   */
  pulse: (element) => {
    return gsap.to(element, {
      scale: 1.1,
      duration: 0.8,
      repeat: -1,
      yoyo: true,
      ease: 'power1.inOut',
    });
  },

  /**
   * 櫻花飄落動畫
   */
  sakuraFall: (container, count = 10) => {
    const petals = [];

    for (let i = 0; i < count; i++) {
      const petal = document.createElement('div');
      petal.className = 'sakura-petal';
      petal.style.cssText = `
        position: absolute;
        width: 10px;
        height: 10px;
        background: linear-gradient(45deg, #fce8ef, #f4a8c4);
        border-radius: 0 100% 0 100%;
        opacity: 0.7;
        left: ${Math.random() * 100}%;
        top: -20px;
      `;
      container.appendChild(petal);
      petals.push(petal);
    }

    petals.forEach((petal, index) => {
      gsap.to(petal, {
        y: window.innerHeight + 100,
        x: `+=${Math.random() * 200 - 100}`,
        rotation: Math.random() * 360,
        duration: Math.random() * 10 + 10,
        repeat: -1,
        delay: index * 0.5,
        ease: 'none',
      });
    });
  },

  /**
   * 錯誤震動動畫
   */
  shake: (element) => {
    return gsap.to(element, {
      x: [-10, 10, -10, 10, 0],
      duration: 0.5,
      ease: 'power2.inOut',
    });
  },

  /**
   * 提示動畫
   */
  tooltip: (element, show = true) => {
    return gsap.to(element, {
      opacity: show ? 1 : 0,
      y: show ? 0 : 10,
      duration: 0.3,
      ease: 'power2.out',
    });
  },
};

export default animations;