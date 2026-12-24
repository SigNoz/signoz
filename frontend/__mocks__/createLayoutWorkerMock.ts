// Test stub for the flame graph's layout worker: jest can't parse
// `import.meta.url` (see moduleNameMapper in jest.config.ts). jsdom has no
// Worker, so the hook computes the layout in place and never calls this.
export function createLayoutWorker(): Worker {
	throw new Error('No layout worker under jest');
}
