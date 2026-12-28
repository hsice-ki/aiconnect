// The connect window while the wallet's own window waits for the visitor (#994). A click on the page behind the
// wallet's window hides it, and the window the site shows then says "Continue in AI Wallet" with nothing to press, so
// the visitor who lost the wallet's window had to close the connect window and start over. It carries a button that
// asks the wallet again for the AI the visitor picked.

import { expect, test } from '@playwright/test';

interface SeenByTheWallet {
  // The AI each connect asked for.
  askedFor: (string | undefined)[];
}

test('a visitor who lost the wallet window asks for it again from the connect window', async ({ page }) => {
  await page.addInitScript(() => {
    const seen = window as unknown as SeenByTheWallet;
    seen.askedFor = [];
    Object.assign(window, {
      aiwallet: {
        isAIWallet: true,
        opensOnAccount: true,
        // The wallet answers its status, then holds every connect until the visitor decides in its own window.
        request: (method: string, params?: { provider?: string }) => {
          if (method === 'status') {
            return Promise.resolve({ connected: false });
          }
          seen.askedFor.push(params?.provider);
          return new Promise(() => undefined);
        },
        onLink: () => () => undefined,
      },
    });
  });
  const askedFor = () => page.evaluate(() => (window as unknown as SeenByTheWallet).askedFor);
  await page.goto('/');
  await page.getByRole('button', { name: 'Connect your AI' }).click();
  const dialog = page.getByRole('dialog', { name: 'Connect your AI' });
  await dialog.locator('.aic-choice[data-provider="claude"]').click();
  await expect(dialog.getByText('Continue in AI Wallet')).toBeVisible();
  await expect.poll(askedFor).toEqual(['claude']);
  await dialog.getByRole('button', { name: 'Connect AI Wallet' }).click();
  await expect.poll(askedFor).toEqual(['claude', 'claude']);
  await expect(dialog.getByText('Continue in AI Wallet')).toBeVisible();
});
