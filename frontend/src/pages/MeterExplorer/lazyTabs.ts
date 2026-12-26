import Loadable from 'components/Loadable';

export const ExplorerPage = Loadable(
	() => import('container/MeterExplorer/Explorer'),
);

export const BreakDownPage = Loadable(
	() => import('container/MeterExplorer/Breakdown/BreakDown'),
);
