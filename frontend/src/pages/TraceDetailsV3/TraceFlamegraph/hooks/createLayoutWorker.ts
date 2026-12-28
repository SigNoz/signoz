export function createLayoutWorker(): Worker {
	return new Worker(new URL('../visualLayout.worker.ts', import.meta.url), {
		type: 'module',
	});
}
