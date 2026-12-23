import { useState } from 'react';
import { Color } from '@signozhq/design-tokens';
import { Badge } from '@signozhq/ui/badge';
import { Button } from '@signozhq/ui/button';
import { ToggleGroup } from '@signozhq/ui/toggle-group';
import { TimelineFilter } from 'container/AlertHistory/types';
import { Undo } from '@signozhq/icons';

import './Tabs2.styles.scss';

interface Tab {
	value: string;
	label: string | JSX.Element;
	disabled?: boolean;
	icon?: JSX.Element;
	isBeta?: boolean;
	/** Optional `data-testid` for the tab button. */
	testId?: string;
}

interface TimelineTabsProps {
	tabs: Tab[];
	onSelectTab?: (selectedTab: TimelineFilter) => void;
	initialSelectedTab?: string;
	hasResetButton?: boolean;
}

function Tabs2({
	tabs,
	onSelectTab,
	initialSelectedTab,
	hasResetButton,
}: TimelineTabsProps): JSX.Element {
	const [selectedTab, setSelectedTab] = useState<string>(
		initialSelectedTab || tabs[0].value,
	);

	const handleTabClick = (tabValue: string): void => {
		setSelectedTab(tabValue);
		if (onSelectTab) {
			onSelectTab(tabValue as TimelineFilter);
		}
	};

	return (
		<div className="tabs-wrapper">
			{hasResetButton && selectedTab !== tabs[0].value && (
				<Button
					variant="outlined"
					color="secondary"
					size="md"
					onClick={(): void => handleTabClick(tabs[0].value)}
					prefix={<Undo size={14} color={Color.TEXT_VANILLA_400} />}
				>
					Reset
				</Button>
			)}
			<ToggleGroup
				type="single"
				variant="outlined"
				color="secondary"
				size="md"
				value={selectedTab}
				onChange={handleTabClick}
				items={tabs.map((tab) => ({
					value: tab.value,
					label: tab.isBeta ? (
						<>
							{tab.label}
							<Badge variant="solid" color="primary">
								Beta
							</Badge>
						</>
					) : (
						tab.label
					),
					prefix: tab.icon,
					testId: tab.testId,
					...(tab.disabled ? { disabled: true, disabledTooltip: undefined } : {}),
				}))}
			/>
		</div>
	);
}

Tabs2.defaultProps = {
	initialSelectedTab: '',
	onSelectTab: (): void => {},
	hasResetButton: false,
};

export default Tabs2;
