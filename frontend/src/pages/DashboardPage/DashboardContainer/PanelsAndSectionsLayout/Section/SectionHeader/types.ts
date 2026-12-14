import type { DashboardControls } from '../../../controls/types';

/** One handler per `sectionActions` control; `undefined` where the host hides it. */
export type SectionHeaderActions = {
	[K in keyof DashboardControls['sectionActions'] as `on${Capitalize<K>}`]-?:
		| (() => void)
		| undefined;
};
