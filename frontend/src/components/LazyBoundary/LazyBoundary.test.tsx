import { ComponentType, lazy, ReactNode } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { lazyRetry } from 'utils/lazyWithRetries';

import LazyBoundary from './index';

// Under React's 300 ms minimum for a fallback.
const SOON_MS = 200;

const wait = (ms: number): Promise<void> =>
	new Promise((resolve) => {
		setTimeout(resolve, ms);
	});

function deferredPage(text: string): {
	Page: ComponentType;
	load: () => void;
} {
	let load = (): void => {};
	const chunk = new Promise<{ default: ComponentType }>((resolve) => {
		load = (): void => resolve({ default: () => <p>{text}</p> });
	});
	return { Page: lazy(() => lazyRetry(() => chunk)), load: () => load() };
}

describe('LazyBoundary', () => {
	const env = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
	const actEnvironment = env.IS_REACT_ACT_ENVIRONMENT;
	let container: HTMLElement;
	let root: Root;

	const show = (page: ReactNode): void =>
		root.render(<LazyBoundary fallback="Loading">{page}</LazyBoundary>);

	beforeEach(() => {
		// React skips the minimum inside act.
		env.IS_REACT_ACT_ENVIRONMENT = false;
		container = document.createElement('div');
		root = createRoot(container);
	});

	afterEach(() => {
		root.unmount();
		env.IS_REACT_ACT_ENVIRONMENT = actEnvironment;
	});

	it('replaces the fallback as soon as the chunk arrives', async () => {
		const { Page, load } = deferredPage('Logs');
		show(<Page />);
		await wait(20);
		expect(container).toHaveTextContent('Loading');

		load();
		await wait(SOON_MS);
		expect(container.innerHTML).toBe('<p>Logs</p>');
	});

	it('does so when it already showed another page', async () => {
		const logs = deferredPage('Logs');
		const traces = deferredPage('Traces');
		logs.load();
		show(<logs.Page />);
		await wait(SOON_MS);
		expect(container).toHaveTextContent('Logs');

		show(<traces.Page />);
		await wait(20);
		expect(container).toHaveTextContent('Loading');

		traces.load();
		await wait(SOON_MS);
		expect(container.innerHTML).toBe('<p>Traces</p>');
	});
});
