import React, { ComponentType, Suspense } from 'react';
import { ErrorBoundary } from '@sentry/react';
import { SESSIONSTORAGE } from 'constants/sessionStorage';
import { render, screen } from 'tests/test-utils';

import Loadable from './index';

// Sample component to be loaded lazily
function SampleComponent(): JSX.Element {
	return <div data-testid="sample-component">Sample Component</div>;
}

const loadSampleComponent = (): Promise<{
	default: ComponentType;
}> => Promise.resolve({ default: SampleComponent });

describe('Loadable', () => {
	it('should render the lazily loaded component', async () => {
		const LoadableSampleComponent = Loadable(loadSampleComponent);

		render(
			<Suspense fallback={<div data-testid="loading">Loading...</div>}>
				<LoadableSampleComponent />
			</Suspense>,
		);

		expect(screen.getByTestId('loading')).toBeInTheDocument();
		await expect(
			screen.findByTestId('sample-component'),
		).resolves.toHaveTextContent('Sample Component');
		expect(screen.queryByTestId('loading')).not.toBeInTheDocument();
	});

	it('should call lazy with the provided import path', () => {
		const reactLazySpy = jest.spyOn(React, 'lazy');
		Loadable(loadSampleComponent);

		expect(reactLazySpy).toHaveBeenCalledTimes(1);
		expect(reactLazySpy).toHaveBeenCalledWith(expect.any(Function));

		reactLazySpy.mockRestore();
	});

	it('rejects a module without a default export', async () => {
		sessionStorage.setItem(SESSIONSTORAGE.LAZY_RELOADED_AT, String(Date.now()));
		// @ts-expect-error a broken chunk can load without its exports
		const LoadableBrokenComponent = Loadable(() => Promise.resolve({}));

		render(
			<ErrorBoundary
				fallback={({ error }): JSX.Element => (
					<div data-testid="load-error">{String(error)}</div>
				)}
			>
				<Suspense fallback={<div data-testid="loading">Loading...</div>}>
					<LoadableBrokenComponent />
				</Suspense>
			</ErrorBoundary>,
		);

		await expect(screen.findByTestId('load-error')).resolves.toHaveTextContent(
			'Lazy module has no default export',
		);
		sessionStorage.clear();
	});
});
