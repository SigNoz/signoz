import { useMemo, useState } from 'react';
import { Color } from '@signozhq/design-tokens';
import { Button } from 'antd';
import { useIsDarkMode } from 'hooks/useDarkMode';
import { useAppLocation } from 'lib/router/useAppLocation';
import { navigate } from 'lib/router/navigation';
import { ArrowRight } from '@signozhq/icons';
import { getUnstableCurrentSearchParams } from 'utils/getUnstableCurrentSearchParams';

import TopContributorsContent from './TopContributorsContent';
import { TopContributorsCardProps } from './types';
import ViewAllDrawer from './ViewAllDrawer';

import './TopContributorsCard.styles.scss';

function TopContributorsCard({
	topContributorsData,
	totalCurrentTriggers,
}: TopContributorsCardProps): JSX.Element {
	const { search } = useAppLocation();
	const searchParams = useMemo(() => new URLSearchParams(search), [search]);

	const viewAllTopContributorsParam = searchParams.get('viewAllTopContributors');

	const [isViewAllVisible, setIsViewAllVisible] = useState(
		!!viewAllTopContributorsParam,
	);

	const isDarkMode = useIsDarkMode();

	const toggleViewAllDrawer = (): void => {
		const params = getUnstableCurrentSearchParams();
		if (isViewAllVisible) {
			params.delete('viewAllTopContributors');
		} else {
			params.set('viewAllTopContributors', 'true');
		}
		setIsViewAllVisible(!isViewAllVisible);
		navigate({ search: params.toString(), hash: window.location.hash });
	};

	return (
		<>
			<div className="top-contributors-card" data-testid="top-contributors-card">
				<div className="top-contributors-card__header">
					<div className="title">top contributors</div>
					{topContributorsData.length > 3 && (
						<Button
							type="text"
							className="view-all"
							onClick={toggleViewAllDrawer}
							data-testid="top-contributors-view-all"
						>
							<div className="label">View all</div>
							<div className="icon">
								<ArrowRight
									size={14}
									color={isDarkMode ? Color.BG_VANILLA_400 : Color.BG_INK_400}
								/>
							</div>
						</Button>
					)}
				</div>

				<TopContributorsContent
					topContributorsData={topContributorsData}
					totalCurrentTriggers={totalCurrentTriggers}
				/>
			</div>
			{isViewAllVisible && (
				<ViewAllDrawer
					isViewAllVisible={isViewAllVisible}
					toggleViewAllDrawer={toggleViewAllDrawer}
					totalCurrentTriggers={totalCurrentTriggers}
					topContributorsData={topContributorsData}
				/>
			)}
		</>
	);
}

export default TopContributorsCard;
