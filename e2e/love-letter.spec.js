import { test, expect } from '@playwright/test';

/**
 * Love Letter Game - E2E Test Suite
 *
 * 測試涵蓋：
 * - 登入系統和表單驗證
 * - 遊戲大廳功能
 * - 遊戲主要功能
 * - 視覺回歸測試
 * - 響應式佈局測試
 */

test.describe('Love Letter Game - 完整測試', () => {

  // ===== 基本功能測試 =====
  test.describe('基本功能測試', () => {

    test('遊戲頁面正常載入', async ({ page }) => {
      await page.goto('/');

      // 檢查頁面標題
      await expect(page).toHaveTitle(/Love Letter/);

      // 檢查主標題存在
      const title = page.getByTestId('game-title');
      await expect(title).toBeVisible();
      await expect(title).toHaveText('情書');

      // 檢查副標題
      const subtitle = page.getByTestId('game-subtitle');
      await expect(subtitle).toBeVisible();
      await expect(subtitle).toHaveText('Love Letter');
    });

    test('登入表單元素存在且可見', async ({ page }) => {
      await page.goto('/');

      // 檢查登入/註冊標籤
      const loginTab = page.getByTestId('login-tab');
      const registerTab = page.getByTestId('register-tab');
      await expect(loginTab).toBeVisible();
      await expect(registerTab).toBeVisible();

      // 檢查登入表單元素
      await expect(page.getByTestId('email-input')).toBeVisible();
      await expect(page.getByTestId('password-input')).toBeVisible();
      await expect(page.getByTestId('submit-button')).toBeVisible();
      await expect(page.getByTestId('submit-button')).toHaveText('進入遊戲');
    });

    test('切換到註冊表單顯示用戶名輸入', async ({ page }) => {
      await page.goto('/');

      // 點擊註冊標籤
      await page.getByTestId('register-tab').click();

      // 等待動畫完成
      await page.waitForTimeout(500);

      // 檢查用戶名輸入框出現
      const usernameInput = page.getByTestId('username-input');
      await expect(usernameInput).toBeVisible();

      // 檢查提交按鈕文字變更
      await expect(page.getByTestId('submit-button')).toHaveText('創建帳號');
    });

  });

  // ===== 互動測試 =====
  test.describe('互動測試', () => {

    test('登入表單輸入功能正常', async ({ page }) => {
      await page.goto('/');

      // 輸入郵箱
      const emailInput = page.getByTestId('email-input');
      await emailInput.fill('test@example.com');
      await expect(emailInput).toHaveValue('test@example.com');

      // 輸入密碼
      const passwordInput = page.getByTestId('password-input');
      await passwordInput.fill('password123');
      await expect(passwordInput).toHaveValue('password123');
    });

    test('表單標籤切換動畫正常', async ({ page }) => {
      await page.goto('/');

      // 初始狀態應該是登入
      const loginTab = page.getByTestId('login-tab');
      await expect(loginTab).toHaveClass(/bg-royal-purple/);

      // 點擊註冊標籤
      await page.getByTestId('register-tab').click();

      // 等待動畫
      await page.waitForTimeout(400);

      // 註冊標籤應該變為活動狀態
      const registerTab = page.getByTestId('register-tab');
      await expect(registerTab).toHaveClass(/bg-royal-purple/);
    });

    test('註冊表單完整填寫', async ({ page }) => {
      await page.goto('/');

      // 切換到註冊
      await page.getByTestId('register-tab').click();
      await page.waitForTimeout(500);

      // 填寫所有欄位
      await page.getByTestId('username-input').fill('TestPlayer');
      await page.getByTestId('email-input').fill('test@example.com');
      await page.getByTestId('password-input').fill('password123');

      // 驗證輸入值
      await expect(page.getByTestId('username-input')).toHaveValue('TestPlayer');
      await expect(page.getByTestId('email-input')).toHaveValue('test@example.com');
      await expect(page.getByTestId('password-input')).toHaveValue('password123');
    });

    test('提交按鈕可點擊', async ({ page }) => {
      await page.goto('/');

      const submitButton = page.getByTestId('submit-button');

      // 檢查按鈕可點擊
      await expect(submitButton).toBeEnabled();

      // 點擊按鈕（不驗證後續行為，因為沒有實際後端）
      await submitButton.click();
    });

  });

  // ===== 視覺回歸測試 =====
  test.describe('視覺回歸測試', () => {

    test('登入頁面截圖對比', async ({ page }) => {
      await page.goto('/');

      // 等待動畫完成
      await page.waitForTimeout(1000);

      // 截圖對比（首次運行會生成基準圖）
      await expect(page).toHaveScreenshot('login-page.png', {
        maxDiffPixels: 100,
        fullPage: true,
      });
    });

    test('註冊表單截圖對比', async ({ page }) => {
      await page.goto('/');

      // 切換到註冊
      await page.getByTestId('register-tab').click();
      await page.waitForTimeout(1000);

      // 截圖對比
      await expect(page).toHaveScreenshot('register-page.png', {
        maxDiffPixels: 100,
        fullPage: true,
      });
    });

    test('背景動畫元素存在', async ({ page }) => {
      await page.goto('/');

      // 等待 GSAP 動畫初始化
      await page.waitForTimeout(500);

      // 檢查櫻花花瓣元素
      const petals = page.locator('.sakura-petal');
      const petalCount = await petals.count();
      expect(petalCount).toBeGreaterThan(0);

      // 檢查光暈效果
      const glowOrbs = page.locator('.glow-orb');
      const orbCount = await glowOrbs.count();
      expect(orbCount).toBeGreaterThanOrEqual(2);
    });

  });

  // ===== 響應式佈局測試 =====
  test.describe('響應式佈局測試', () => {

    test('手機版佈局 (375x667)', async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 667 });
      await page.goto('/');

      // 檢查主要元素可見
      await expect(page.getByTestId('game-title')).toBeVisible();
      await expect(page.getByTestId('email-input')).toBeVisible();
      await expect(page.getByTestId('submit-button')).toBeVisible();

      // 截圖
      await expect(page).toHaveScreenshot('mobile-portrait.png', {
        maxDiffPixels: 100,
      });
    });

    test('手機橫屏佈局 (667x375)', async ({ page }) => {
      await page.setViewportSize({ width: 667, height: 375 });
      await page.goto('/');

      // 檢查主要元素可見
      await expect(page.getByTestId('game-title')).toBeVisible();
      await expect(page.getByTestId('email-input')).toBeVisible();

      // 截圖
      await expect(page).toHaveScreenshot('mobile-landscape.png', {
        maxDiffPixels: 100,
      });
    });

    test('平板版佈局 (768x1024)', async ({ page }) => {
      await page.setViewportSize({ width: 768, height: 1024 });
      await page.goto('/');

      // 檢查主要元素可見
      await expect(page.getByTestId('game-title')).toBeVisible();
      await expect(page.getByTestId('submit-button')).toBeVisible();

      // 截圖
      await expect(page).toHaveScreenshot('tablet.png', {
        maxDiffPixels: 100,
      });
    });

    test('桌面版佈局 (1920x1080)', async ({ page }) => {
      await page.setViewportSize({ width: 1920, height: 1080 });
      await page.goto('/');

      // 檢查主要元素可見
      await expect(page.getByTestId('game-title')).toBeVisible();
      await expect(page.getByTestId('login-header')).toBeVisible();

      // 截圖
      await expect(page).toHaveScreenshot('desktop.png', {
        maxDiffPixels: 100,
      });
    });

  });

  // ===== 無障礙測試 =====
  test.describe('無障礙測試', () => {

    test('表單元素有正確的標籤', async ({ page }) => {
      await page.goto('/');

      // 檢查標籤文字
      await expect(page.locator('label:has-text("電子郵件")')).toBeVisible();
      await expect(page.locator('label:has-text("密碼")')).toBeVisible();
    });

    test('註冊表單有用戶名標籤', async ({ page }) => {
      await page.goto('/');

      await page.getByTestId('register-tab').click();
      await page.waitForTimeout(500);

      await expect(page.locator('label:has-text("玩家暱稱")')).toBeVisible();
    });

    test('表單輸入框有正確的 placeholder', async ({ page }) => {
      await page.goto('/');

      const emailInput = page.getByTestId('email-input');
      await expect(emailInput).toHaveAttribute('placeholder', 'your@email.com');

      const passwordInput = page.getByTestId('password-input');
      await expect(passwordInput).toHaveAttribute('placeholder', '••••••••');
    });

  });

  // ===== 效能測試 =====
  test.describe('效能測試', () => {

    test('頁面載入時間合理', async ({ page }) => {
      const startTime = Date.now();
      await page.goto('/');

      // 等待主要內容載入
      await page.getByTestId('game-title').waitFor({ state: 'visible' });

      const loadTime = Date.now() - startTime;

      // 頁面應該在 5 秒內載入完成
      expect(loadTime).toBeLessThan(5000);
      console.log(`頁面載入時間: ${loadTime}ms`);
    });

    test('動畫不影響主要內容顯示', async ({ page }) => {
      await page.goto('/');

      // 主要表單元素應該快速可見（不等動畫完成）
      await expect(page.getByTestId('email-input')).toBeVisible({ timeout: 2000 });
      await expect(page.getByTestId('password-input')).toBeVisible({ timeout: 2000 });
      await expect(page.getByTestId('submit-button')).toBeVisible({ timeout: 2000 });
    });

  });

  // ===== 邊界情況測試 =====
  test.describe('邊界情況測試', () => {

    test('清空輸入框後仍可正常輸入', async ({ page }) => {
      await page.goto('/');

      const emailInput = page.getByTestId('email-input');

      // 輸入
      await emailInput.fill('test@example.com');
      await expect(emailInput).toHaveValue('test@example.com');

      // 清空
      await emailInput.clear();
      await expect(emailInput).toHaveValue('');

      // 再次輸入
      await emailInput.fill('new@example.com');
      await expect(emailInput).toHaveValue('new@example.com');
    });

    test('快速切換標籤不會破壞表單狀態', async ({ page }) => {
      await page.goto('/');

      // 快速切換多次
      for (let i = 0; i < 5; i++) {
        await page.getByTestId('register-tab').click();
        await page.waitForTimeout(100);
        await page.getByTestId('login-tab').click();
        await page.waitForTimeout(100);
      }

      // 表單應該仍然正常
      await expect(page.getByTestId('email-input')).toBeVisible();
      await expect(page.getByTestId('password-input')).toBeVisible();
    });

    test('輸入超長文字不會破壞佈局', async ({ page }) => {
      await page.goto('/');

      const longEmail = 'a'.repeat(100) + '@example.com';
      const emailInput = page.getByTestId('email-input');

      await emailInput.fill(longEmail);
      await expect(emailInput).toHaveValue(longEmail);

      // 檢查佈局沒有破壞
      await expect(page.getByTestId('submit-button')).toBeVisible();
    });

  });

});
