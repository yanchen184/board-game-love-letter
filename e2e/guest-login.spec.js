import { test, expect } from '@playwright/test';

/**
 * 訪客登入功能測試
 */

test.describe('訪客登入功能', () => {

  test('訪客登入按鈕存在且可見', async ({ page }) => {
    await page.goto('/');

    // 檢查訪客登入按鈕
    const guestButton = page.getByTestId('guest-login-button');
    await expect(guestButton).toBeVisible();
    await expect(guestButton).toContainText('快速開始');
    await expect(guestButton).toContainText('訪客');
  });

  test('點擊訪客登入按鈕進入遊戲大廳', async ({ page }) => {
    await page.goto('/');

    // 點擊訪客登入按鈕
    const guestButton = page.getByTestId('guest-login-button');
    await guestButton.click();

    // 等待頁面跳轉
    await page.waitForTimeout(1000);

    // 應該看到遊戲大廳的元素
    // 這裡可以根據實際的大廳組件調整檢查條件
    const url = page.url();
    console.log('Current URL after guest login:', url);

    // 驗證不再顯示登入頁面的標題
    const gameTitle = page.getByTestId('game-title');
    const isLoginPageVisible = await gameTitle.isVisible().catch(() => false);

    // 如果登入成功，登入頁面應該不可見
    // 或者頁面內容已經改變
    expect(isLoginPageVisible).toBe(false);
  });

  test('訪客登入按鈕有正確的樣式和動畫', async ({ page }) => {
    await page.goto('/');

    const guestButton = page.getByTestId('guest-login-button');

    // 檢查按鈕樣式
    await expect(guestButton).toHaveClass(/bg-gradient-to-r/);
    await expect(guestButton).toHaveClass(/from-pink-500/);

    // 檢查按鈕包含圖標
    const svgs = await guestButton.locator('svg').count();
    expect(svgs).toBeGreaterThanOrEqual(2); // 應該有兩個閃電圖標
  });

  test('訪客登入按鈕在頁面頂部顯眼位置', async ({ page }) => {
    await page.goto('/');

    const guestButton = page.getByTestId('guest-login-button');
    const loginCard = page.locator('.bg-parchment\\/95').first();

    // 訪客按鈕應該在登入卡片上方
    const guestButtonBox = await guestButton.boundingBox();
    const loginCardBox = await loginCard.boundingBox();

    expect(guestButtonBox.y).toBeLessThan(loginCardBox.y);
  });

  test('訪客登入按鈕 hover 效果', async ({ page }) => {
    await page.goto('/');

    const guestButton = page.getByTestId('guest-login-button');

    // 懸停在按鈕上
    await guestButton.hover();

    // 等待動畫
    await page.waitForTimeout(300);

    // 按鈕應該仍然可見
    await expect(guestButton).toBeVisible();
  });

});
