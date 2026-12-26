import { Drawer } from '@signozhq/ui/drawer';
import { AlertRuleStats, AlertRuleTopContributors } from 'types/api/alerts/def';

import TopContributorsRows from './TopContributorsRows';

function ViewAllDrawer({
	isViewAllVisible,
	toggleViewAllDrawer,
	totalCurrentTriggers,
	topContributorsData,
}: {
	isViewAllVisible: boolean;
	toggleViewAllDrawer: () => void;
	topContributorsData: AlertRuleTopContributors[];
	totalCurrentTriggers: AlertRuleStats['totalCurrentTriggers'];
}): JSX.Element {
	return (
		<Drawer
			type="inspector"
			stack="overlay"
			open={isViewAllVisible}
			onClose={toggleViewAllDrawer}
			width="wide"
			title="Viewing All Contributors"
		>
			<div
				className="top-contributors-card--view-all"
				data-testid="top-contributors-drawer"
			>
				<div className="top-contributors-card__content">
					<TopContributorsRows
						topContributors={topContributorsData}
						totalCurrentTriggers={totalCurrentTriggers}
					/>
				</div>
			</div>
		</Drawer>
	);
}

export default ViewAllDrawer;
