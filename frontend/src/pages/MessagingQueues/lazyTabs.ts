import Loadable from 'components/Loadable';

export const MessagingQueues = Loadable(() => import('./MessagingQueues'));

export const MQDetailPage = Loadable(
	() => import('./MQDetailPage/MQDetailPage'),
);

export const CeleryTask = Loadable(
	() => import('../Celery/CeleryTask/CeleryTask'),
);

export const CeleryOverview = Loadable(
	() => import('pages/Celery/CeleryOverview/CeleryOverview'),
);
