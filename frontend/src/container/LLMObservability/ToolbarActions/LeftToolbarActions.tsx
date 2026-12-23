import { ArrowUpToLine, Filter } from '@signozhq/icons';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Button } from '@signozhq/ui/button';
import { ExplorerViews } from 'pages/LogsExplorer/utils';

import { TOOLBAR_VIEW_CONFIG } from './toolbarViewsConfig';

import './ToolbarActions.styles.scss';

interface ToolbarViewItem {
	name: string;
	key: string;
	show?: boolean;
	disabled?: boolean;
}

interface LeftToolbarActionsProps {
	items: Record<string, ToolbarViewItem>;
	selectedView: string;
	onChangeSelectedView: (view: ExplorerViews) => void;
	showFilter: boolean;
	handleFilterVisibilityChange: () => void;
}

const SELECTED_VARIANT = { variant: 'solid', color: 'primary' } as const;
const IDLE_VARIANT = { variant: 'ghost', color: 'secondary' } as const;

export default function LeftToolbarActions({
	items,
	selectedView,
	onChangeSelectedView,
	showFilter,
	handleFilterVisibilityChange,
}: LeftToolbarActionsProps): JSX.Element {
	return (
		<div className="left-toolbar">
			{!showFilter && (
				<div className="filter-btn">
					<Tooltip title="Show Filters">
						<Button
							variant="outlined"
							color="secondary"
							size="md"
							aria-label="Show Filters"
							onClick={handleFilterVisibilityChange}
							prefix={<Filter size={12} />}
						>
							<ArrowUpToLine size={12} style={{ transform: 'rotate(90deg)' }} />
						</Button>
					</Tooltip>
				</div>
			)}
			{/* Buttons render in the order the caller declares its views. */}
			<div className="left-toolbar-query-actions">
				{Object.values(items).map((item) => {
					const config = TOOLBAR_VIEW_CONFIG[item?.key];

					if (!item?.show || !config) {
						return null;
					}

					const { icon: Icon, label, testId } = config;
					const isSelected = selectedView === item.key;

					return (
						<Tooltip key={item.key} title={label}>
							<Button
								{...(isSelected ? SELECTED_VARIANT : IDLE_VARIANT)}
								size="md"
								disabled={item.disabled}
								disabledTooltip={undefined}
								aria-pressed={isSelected}
								onClick={(): void => onChangeSelectedView(item.key as ExplorerViews)}
								prefix={<Icon size={14} data-testid={testId} />}
							>
								{label}
							</Button>
						</Tooltip>
					);
				})}
			</div>
		</div>
	);
}
