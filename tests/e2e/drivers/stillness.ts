import type { Locator } from '@playwright/test';

const STILL_MS = 150;

/**
 * Waits for an element to stop moving. Playwright's own check accepts two equal
 * frames, so inside a panel that is still opening the release can land on
 * whatever slid under the pointer after the press.
 */
export async function waitUntilStill(target: Locator): Promise<void> {
	await target.evaluate(
		(element, stillMs) =>
			new Promise<void>((resolve) => {
				let top = Number.NaN;
				let since = 0;
				const check = (now: number): void => {
					const current = element.getBoundingClientRect().top;
					if (current !== top) {
						top = current;
						since = now;
					}
					if (now - since >= stillMs) {
						resolve();
						return;
					}
					requestAnimationFrame(check);
				};
				requestAnimationFrame(check);
			}),
		STILL_MS,
	);
}
