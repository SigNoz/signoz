import { useCallback } from 'react';
import { Select, SelectItemKind } from '@signozhq/ui/select';
import { Typography } from '@signozhq/ui/typography';
import { QueryParams } from 'constants/query';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { PanelTypesWithData } from 'container/WidgetCard/panelTypeItems';
import { handleQueryChange } from 'lib/query/panelQuery';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { Query } from 'types/api/queryBuilder/queryBuilderData';

import 'container/WidgetCard/Card/FullView/PanelTypeSelector.scss';

interface PanelTypeSelectorProps {
	selectedPanelType: PANEL_TYPES;
	disabled?: boolean;
	query: Query;
	widgetId: string;
}

function PanelTypeSelector({
	selectedPanelType,
	disabled = false,
	query,
	widgetId,
}: PanelTypeSelectorProps): JSX.Element {
	const { redirectWithQueryBuilderData } = useQueryBuilder();

	const handleChange = useCallback(
		(value: string | undefined): void => {
			const newPanelType = PanelTypesWithData.find(
				(item) => item.name === value,
			)?.name;
			if (!newPanelType) {
				return;
			}
			// Transform the query for the new panel type using handleQueryChange
			const transformedQuery = handleQueryChange(
				newPanelType as any,
				query,
				selectedPanelType,
			);

			// Use redirectWithQueryBuilderData to update URL with transformed query and new panel type
			redirectWithQueryBuilderData(
				transformedQuery,
				{
					[QueryParams.expandedWidgetId]: widgetId,
					[QueryParams.graphType]: newPanelType,
				},
				undefined,
				true,
			);
		},
		[redirectWithQueryBuilderData, query, selectedPanelType, widgetId],
	);

	return (
		<div className="panel-type-selector">
			<Select
				onChange={handleChange}
				value={selectedPanelType}
				placeholder="Panel type"
				testId="panel-change-select"
				disabled={disabled}
				disabledTooltip={undefined}
				items={PanelTypesWithData.map((item) => ({
					type: SelectItemKind.Item,
					value: item.name,
					label: (
						<div className="view-panel-select-option">
							<div className="icon">{item.icon}</div>
							<Typography
								variant="paragraph"
								size="base"
								weight="regular"
								color="inherit"
								as="span"
								textOverflow="wrap"
							>
								{item.display}
							</Typography>
						</div>
					),
				}))}
			/>
		</div>
	);
}

PanelTypeSelector.defaultProps = {
	disabled: false,
};

export default PanelTypeSelector;
