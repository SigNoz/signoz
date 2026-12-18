import { Drawer } from '@signozhq/ui/drawer';
import CloseOnOutsidePress from 'components/DetailsPanel/CloseOnOutsidePress/CloseOnOutsidePress';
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
		<CloseOnOutsidePress isOpen={isViewAllVisible} onClose={toggleViewAllDrawer}>
			<Drawer
				type="inspector"
				stack="overlay"
				width="extra-wide"
				closePosition="start"
				title="Viewing All Contributors"
				open={isViewAllVisible}
				onClose={toggleViewAllDrawer}
				testId="top-contributors-drawer"
			>
				<div className="top-contributors-card--view-all">
					<div className="top-contributors-card__content">
						<TopContributorsRows
							topContributors={topContributorsData}
							totalCurrentTriggers={totalCurrentTriggers}
						/>
					</div>
				</div>
			</Drawer>
		</CloseOnOutsidePress>
	);
}

export default ViewAllDrawer;
