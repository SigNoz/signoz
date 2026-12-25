import { preloadRoute } from '../preloadRoute';
import { runBackgroundPreload } from '../runBackgroundPreload';

jest.mock('../preloadRoute', () => ({ preloadRoute: jest.fn() }));

const mockPreloadRoute = jest.mocked(preloadRoute);

it('defers only the imports of the preload itself', async () => {
	let deferDuringImports: typeof window.deferPreload;
	mockPreloadRoute.mockImplementation(async () => {
		deferDuringImports = window.deferPreload;
	});

	const preload = runBackgroundPreload('/logs');

	expect(deferDuringImports).toBeDefined();
	expect(window.deferPreload).toBeUndefined();
	await preload;
	expect(mockPreloadRoute).toHaveBeenCalledWith('/logs');
});

it('keeps six files in flight, and a failed one frees its place', async () => {
	const started: number[] = [];
	const settle: { finish: () => void; fail: (error: Error) => void }[] = [];
	const results: Promise<void>[] = [];
	mockPreloadRoute.mockImplementation(async () => {
		for (let i = 0; i < 9; i += 1) {
			const result = window.deferPreload?.(() => {
				started.push(i);
				return new Promise<void>((finish, fail) => {
					settle[i] = { finish, fail };
				});
			});
			if (result) {
				results.push(result);
			}
		}
	});

	await runBackgroundPreload('/logs');
	expect(started).toStrictEqual([0, 1, 2, 3, 4, 5]);

	settle[0].finish();
	await results[0];
	settle[1].fail(new Error('offline'));
	await expect(results[1]).rejects.toThrow('offline');
	await Promise.resolve();

	expect(started).toStrictEqual([0, 1, 2, 3, 4, 5, 6, 7]);
});
