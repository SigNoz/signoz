import Loadable from 'components/Loadable';

export const SummaryPage = Loadable(
	() => import('container/MetricsExplorer/Summary'),
);

export const ExplorerPage = Loadable(
	() => import('container/MetricsExplorer/Explorer'),
);

export const VolumeControlTab = Loadable(
	() =>
		import('container/MetricsExplorer/VolumeControl/components/VolumeControlTab/VolumeControlTab'),
);
