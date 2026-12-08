/**
 * 錄影用的頁面注入腳本（context.addInitScript 執行）：
 * 1. 把帳號名稱換成別名（文字節點、aria-label、title、placeholder）
 * 2. 只有名稱首字的頭像文字換成「◆」
 * 3. 登入表單的 email／密碼欄位模糊
 * 4. 提供 window.__vddCursor 假游標（move／click 漣漪）
 * 5. 左上角兩個 12×12 同步色塊：以 8 階灰度編碼本頁第幾次 click（mod 64），剪輯時用來對齊錄影與事件時間
 * @param {{aliases: Array<[string, string]>}} arg 真名與別名對照
 */
export function maskScript({ aliases }) {
  const pairs = aliases.filter(([name]) => name);
  const initials = new Set(pairs.map(([name]) => name.charAt(0)));
  const swap = (text) => pairs.reduce((s, [name, alias]) => s.split(name).join(alias), text);
  const ATTRS = ['aria-label', 'title', 'placeholder', 'alt'];

  const fixText = (node) => {
    const value = node.nodeValue;
    if (!value) return;
    let next = swap(value);
    if (initials.has(next.trim()) && next.trim().length === 1) next = next.replace(next.trim(), '◆');
    if (next !== value) node.nodeValue = next;
  };
  const fixElement = (el) => {
    for (const attr of ATTRS) {
      const value = el.getAttribute?.(attr);
      if (value) {
        const next = swap(value);
        if (next !== value) el.setAttribute(attr, next);
      }
    }
  };
  const walk = (root) => {
    if (root.nodeType === Node.TEXT_NODE) { fixText(root); return; }
    if (root.nodeType !== Node.ELEMENT_NODE) return;
    fixElement(root);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.nodeType === Node.TEXT_NODE) fixText(n); else fixElement(n);
    }
  };

  const start = () => {
    walk(document.documentElement);
    new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === 'characterData') fixText(r.target);
        else if (r.type === 'attributes') fixElement(r.target);
        else r.addedNodes.forEach(walk);
      }
    }).observe(document.documentElement, {
      subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS,
    });

    const style = document.createElement('style');
    style.textContent = `
      input[type=email], input[name=email], input[type=password], input[name=password] { filter: blur(6px) !important; }
      #__vdd_cursor { position: fixed; left: 0; top: 0; width: 22px; height: 22px; margin: -11px 0 0 -11px;
        border-radius: 50%; background: rgba(255,255,255,.85); border: 2px solid rgba(20,20,20,.85);
        box-shadow: 0 2px 8px rgba(0,0,0,.35); pointer-events: none; z-index: 2147483647;
        transition-property: transform; transition-timing-function: cubic-bezier(.22,.8,.3,1); }
      .__vdd_ripple { position: fixed; width: 22px; height: 22px; margin: -11px 0 0 -11px; border-radius: 50%;
        border: 3px solid rgba(255,196,0,.95); pointer-events: none; z-index: 2147483646;
        animation: __vdd_ripple .6s ease-out forwards; }
      @keyframes __vdd_ripple { to { transform: scale(3); opacity: 0; } }`;
    document.head.appendChild(style);
    const cursor = document.createElement('div');
    cursor.id = '__vdd_cursor';
    cursor.style.transform = `translate(${innerWidth / 2}px, ${innerHeight / 2}px)`;
    document.body.appendChild(cursor);
    const marks = [0, 12].map((left) => {
      const el = document.createElement('div');
      el.style.cssText = `position:fixed;left:${left}px;top:0;width:12px;height:12px;z-index:2147483647;pointer-events:none`;
      document.body.appendChild(el);
      return el;
    });
    const readCount = () => { try { return Number(sessionStorage.getItem('__vdd_clicks')) || 0; } catch { return 0; } };
    const paint = (n) => {
      [n % 8, Math.floor(n / 8) % 8].forEach((level, i) => {
        const v = level * 36;
        marks[i].style.background = `rgb(${v},${v},${v})`;
      });
    };
    let clicks = readCount();
    paint(clicks);
    window.__vddCursor = {
      move(x, y, duration) {
        cursor.style.transitionDuration = `${duration}ms`;
        cursor.style.transform = `translate(${x}px, ${y}px)`;
      },
      click(x, y) {
        clicks += 1;
        try { sessionStorage.setItem('__vdd_clicks', String(clicks)); } catch { /* 無 sessionStorage 時只影響同步標記 */ }
        paint(clicks);
        const ripple = document.createElement('div');
        ripple.className = '__vdd_ripple';
        ripple.style.left = `${x}px`;
        ripple.style.top = `${y}px`;
        document.body.appendChild(ripple);
        setTimeout(() => ripple.remove(), 700);
        return clicks;
      },
    };
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
}
