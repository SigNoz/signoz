import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppContext } from 'providers/App/App';
import TimezoneProvider from 'providers/Timezone';
import { QueryBuilderProvider } from 'providers/QueryBuilder';
import { getAppContextMock } from 'tests/test-utils';
import { TestRouter } from 'tests/router';

export const queryClient = new QueryClient({
	defaultOptions: {
		queries: { refetchOnWindowFocus: false, retry: false },
		mutations: { retry: false },
	},
});

interface WrapperProps {
	children: React.ReactNode;
	initialSearchParams?: string;
	initialPath?: string;
	onUrlUpdate?: (event: { searchParams: URLSearchParams }) => void;
}

export function TestWrapper({
	children,
	initialSearchParams = '',
	initialPath = '/services',
	onUrlUpdate,
}: WrapperProps): JSX.Element {
	const initialEntry = initialSearchParams
		? `${initialPath}?${initialSearchParams}`
		: initialPath;

	return (
		<TestRouter initialRoute={initialEntry}>
			<NuqsTestingAdapter
				searchParams={initialSearchParams}
				onUrlUpdate={onUrlUpdate}
			>
				<QueryClientProvider client={queryClient}>
					<AppContext.Provider value={getAppContextMock('ADMIN')}>
						<TimezoneProvider>
							<QueryBuilderProvider>{children}</QueryBuilderProvider>
						</TimezoneProvider>
					</AppContext.Provider>
				</QueryClientProvider>
			</NuqsTestingAdapter>
		</TestRouter>
	);
}

export function createMockMoment(timestamp: number): {
	toDate: () => Date;
	toISOString: () => string;
	format: () => string;
	toString: () => string;
} {
	const date = new Date(timestamp);
	return {
		toDate: (): Date => date,
		toISOString: (): string => date.toISOString(),
		format: (): string => date.toISOString(),
		toString: (): string => date.toString(),
	};
}
