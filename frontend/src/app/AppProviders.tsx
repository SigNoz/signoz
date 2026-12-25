import { ReactNode } from 'react';
import { HelmetProvider } from 'react-helmet-async';
import { QueryClient, QueryClientProvider } from 'react-query';
import { DrawerProvider } from '@signozhq/ui/drawer';
import { ThemeProvider } from 'hooks/useDarkMode';
import TimezoneProvider from 'providers/Timezone';

import { AppLayer } from './types';

const DRAWER_PAGE_INSET = { bottom: 'var(--bottom-strip-height, 0px)' };

export interface AppProvidersProps {
	children: ReactNode;
	queryClient: QueryClient;
	appContext: AppLayer;
	searchParams: AppLayer;
}

/**
 * The layers that exist before the app knows anything. Mounted for the whole
 * session, including while `AppProvider` is still fetching the user and the boot
 * spinner is on screen, and never remounted after that.
 *
 * A new provider belongs here only if it holds process-wide state that does not
 * depend on the user, the license or the route. One that fetches on mount would
 * fire unauthenticated from here; put it in `AppShell` or lower.
 *
 * The whole stack is the root route's element, so it renders inside the data
 * router: `searchParams` (nuqs) reads the router's `useNavigate` /
 * `useSearchParams`, and the boot spinner renders at a route too.
 */
function AppProviders({
	children,
	queryClient,
	appContext,
	searchParams,
}: AppProvidersProps): JSX.Element {
	return (
		<HelmetProvider>
			{searchParams(
				<ThemeProvider>
					<TimezoneProvider>
						<QueryClientProvider client={queryClient}>
							<DrawerProvider pageInset={DRAWER_PAGE_INSET}>
								{appContext(children)}
							</DrawerProvider>
						</QueryClientProvider>
					</TimezoneProvider>
				</ThemeProvider>,
			)}
		</HelmetProvider>
	);
}

export default AppProviders;
