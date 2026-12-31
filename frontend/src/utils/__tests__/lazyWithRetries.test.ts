const CHUNK_ERROR = new Error('does not provide an export named');
const MINUTE = 60 * 1000;

const originalLocation = window.location;
const reload = jest.fn() as jest.MockedFunction<() => void>;

const failingImport = (): Promise<never> => Promise.reject(CHUNK_ERROR);

type LazyRetry = typeof import('../lazyWithRetries').lazyRetry;

// A fresh module instance stands in for a page load.
async function loadPage(): Promise<LazyRetry> {
	jest.resetModules();
	return (await import('../lazyWithRetries')).lazyRetry;
}

type OnSettled = (outcome: unknown) => void;

function trackOutcome(
	promise: Promise<unknown>,
): jest.MockedFunction<OnSettled> {
	const onSettled = jest.fn() as jest.MockedFunction<OnSettled>;
	void promise.then(() => 'resolved').then(onSettled, onSettled);
	return onSettled;
}

describe('lazyRetry', () => {
	beforeEach(() => {
		jest.useFakeTimers();
		sessionStorage.clear();
		Object.defineProperty(window, 'location', {
			configurable: true,
			value: { pathname: '/', reload },
		});
	});

	afterEach(() => {
		jest.restoreAllMocks();
		jest.useRealTimers();
		Object.defineProperty(window, 'location', {
			configurable: true,
			value: originalLocation,
		});
	});

	it('reloads without rejecting on the first failure', async () => {
		const lazyRetry = await loadPage();

		const onSettled = trackOutcome(lazyRetry(failingImport));
		await jest.advanceTimersByTimeAsync(1000);

		expect(reload).toHaveBeenCalledTimes(1);
		expect(onSettled).not.toHaveBeenCalled();
	});

	it('rejects when the chunk still fails after the reload', async () => {
		trackOutcome((await loadPage())(failingImport));
		await jest.advanceTimersByTimeAsync(1000);

		const lazyRetry = await loadPage();

		await expect(lazyRetry(failingImport)).rejects.toBe(CHUNK_ERROR);
		expect(reload).toHaveBeenCalledTimes(1);
	});

	it('does not reload again when another chunk loads after the reload', async () => {
		trackOutcome((await loadPage())(failingImport));
		await jest.advanceTimersByTimeAsync(1000);

		const lazyRetry = await loadPage();
		await lazyRetry(() => Promise.resolve({}));
		const onSettled = trackOutcome(lazyRetry(failingImport));
		await jest.advanceTimersByTimeAsync(1000);

		expect(reload).toHaveBeenCalledTimes(1);
		expect(onSettled).toHaveBeenCalledWith(CHUNK_ERROR);
	});

	it('keeps a chunk that fails while the page is reloading pending', async () => {
		const lazyRetry = await loadPage();
		trackOutcome(lazyRetry(failingImport));
		await jest.advanceTimersByTimeAsync(100);

		const onSettled = trackOutcome(lazyRetry(failingImport));
		await jest.advanceTimersByTimeAsync(100);

		expect(reload).toHaveBeenCalledTimes(1);
		expect(onSettled).not.toHaveBeenCalled();
	});

	it('reloads again for a failure long after the last reload', async () => {
		trackOutcome((await loadPage())(failingImport));
		await jest.advanceTimersByTimeAsync(6 * MINUTE);

		trackOutcome((await loadPage())(failingImport));
		await jest.advanceTimersByTimeAsync(1000);

		expect(reload).toHaveBeenCalledTimes(2);
	});

	it('rejects when the page is still open 10 seconds after the reload call', async () => {
		const lazyRetry = await loadPage();
		const onSettled = trackOutcome(lazyRetry(failingImport));

		await jest.advanceTimersByTimeAsync(9000);
		expect(onSettled).not.toHaveBeenCalled();

		await jest.advanceTimersByTimeAsync(1000);
		expect(onSettled).toHaveBeenCalledWith(CHUNK_ERROR);
	});

	it('rejects without reloading when sessionStorage is blocked', async () => {
		jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new Error('SecurityError');
		});
		const lazyRetry = await loadPage();

		await expect(lazyRetry(failingImport)).rejects.toBe(CHUNK_ERROR);
		expect(reload).not.toHaveBeenCalled();
	});

	it('resolves with the loaded module', async () => {
		const lazyRetry = await loadPage();
		const module = { default: 'component' };

		await expect(lazyRetry(() => Promise.resolve(module))).resolves.toBe(module);
		expect(reload).not.toHaveBeenCalled();
	});
});
