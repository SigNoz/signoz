import Loadable from 'components/Loadable';

export const TracesExplorer = Loadable(() => import('pages/TracesExplorer'));

export const TracesFunnelDetails = Loadable(
	() => import('pages/TracesFunnelDetails'),
);

export const TracesFunnels = Loadable(() => import('pages/TracesFunnels'));
