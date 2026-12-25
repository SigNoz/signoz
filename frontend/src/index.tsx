import { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient } from '@tanstack/react-query';
import AppProviders from 'app/AppProviders';
import { AppRouterProvider } from 'app/AppRouterProvider';
import { createAppRouter } from 'app/createAppRouter';
import AppRoutes from 'AppRoutes';
import { preloadRoute } from 'AppRoutes/preloadRoute';
import getLocalStorageApi from 'api/browser/localstorage/get';
import { AxiosError } from 'axios';
import { LOCALSTORAGE } from 'constants/localStorage';
import { persistBootQueries } from 'lib/bootQueryCache';
import { configureOverlayScrollbars } from 'lib/configureOverlayScrollbars';
import { getCurrentLocation } from 'lib/router/navigation';
import { NuqsAdapter } from 'nuqs/adapters/react-router/v7';
import { AppProvider } from 'providers/App/App';
import APIError from 'types/api/error';
import { installTranslationResilience } from 'translation-resilience';

// antd 5 mounts static calls (`message.success`) and the button wave through
// `ReactDOM.render`, which React 19 removed.
import '@ant-design/v5-patch-for-react-19';

import './ReactI18';

import 'styles.scss';
import 'lib/uPlotStylesheet';

installTranslationResilience();
configureOverlayScrollbars();

const queryClient = new QueryClient({
	defaultOptions: {
		queries: {
			// The default pauses requests while the browser reports no network, which
			// also happens on air-gapped installs that can reach SigNoz.
			networkMode: 'offlineFirst',
			refetchOnWindowFocus: false,
			retry(failureCount, error): boolean {
				if (
					// in case of manually throwing errors please make sure to send error.response.status
					(error instanceof AxiosError &&
						error.response?.status &&
						error.response?.status >= 400 &&
						error.response?.status <= 499) ||
					(error instanceof APIError &&
						error.getHttpStatusCode() >= 400 &&
						error.getHttpStatusCode() <= 499)
				) {
					return false;
				}
				return failureCount < 2;
			},
		},
		mutations: { networkMode: 'offlineFirst' },
	},
});

persistBootQueries(queryClient);

const searchParams = (children: ReactNode): ReactNode => (
	<NuqsAdapter>{children}</NuqsAdapter>
);

const appContext = (children: ReactNode): ReactNode => (
	<AppProvider>{children}</AppProvider>
);

const container = document.getElementById('root');

if (container) {
	const root = createRoot(container);
	const router = createAppRouter(
		<AppProviders
			queryClient={queryClient}
			appContext={appContext}
			searchParams={searchParams}
		>
			<AppRoutes />
		</AppProviders>,
	);

	// The page mounts only after the session requests, so its chunks download beside them.
	if (getLocalStorageApi(LOCALSTORAGE.IS_LOGGED_IN) === 'true') {
		void preloadRoute(getCurrentLocation().pathname);
	}

	root.render(<AppRouterProvider router={router} />);
}
