import type { RouteTabProps } from 'components/RouteTab/types';
import ROUTES from 'constants/routes';
import AllErrorsContainer from 'container/AllError';
import type { TFunction } from 'i18next';

export const getRoutes = (t: TFunction): RouteTabProps['routes'] => [
	{
		Component: AllErrorsContainer,
		name: t('routes.all_errors').toString(),
		route: ROUTES.ALL_ERROR,
		key: ROUTES.ALL_ERROR,
	},
];
