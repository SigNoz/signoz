import { Combobox, ComboboxItemKind } from '@signozhq/ui/combobox';
import { Select, SelectItemKind } from '@signozhq/ui/select';
import { Typography } from '@signozhq/ui/typography';
import classNames from 'classnames';

import { SPACE_AGGREGATION_OPTIONS } from './constants';
import {
	InspectionStep,
	MetricSpaceAggregationProps,
	SpaceAggregationOptions,
} from './types';

function MetricSpaceAggregation({
	spaceAggregationLabels,
	currentMetricInspectionOptions,
	dispatchMetricInspectionOptions,
	inspectionStep,
}: MetricSpaceAggregationProps): JSX.Element {
	return (
		<div
			data-testid="metric-space-aggregation"
			className="metric-space-aggregation"
		>
			<div
				className={classNames('metric-space-aggregation-header', {
					'selected-step': inspectionStep === InspectionStep.SPACE_AGGREGATION,
				})}
			>
				<Typography
					variant="paragraph"
					size="base"
					weight="regular"
					color="inherit"
					as="span"
					textOverflow="wrap"
				>
					AGGREGATE BY LABELS
				</Typography>
			</div>
			<div className="metric-space-aggregation-content">
				<div className="metric-space-aggregation-content-left">
					<Select
						value={currentMetricInspectionOptions.spaceAggregationOption ?? ''}
						placeholder="Select option"
						onChange={(value): void => {
							const option = Object.values(SpaceAggregationOptions).find(
								(item) => item === value,
							);
							if (option) {
								dispatchMetricInspectionOptions({
									type: 'SET_SPACE_AGGREGATION_OPTION',
									payload: option,
								});
							}
						}}
						width={130}
						disabled={inspectionStep === InspectionStep.TIME_AGGREGATION}
						disabledTooltip="Select a temporal aggregation first"
						items={Object.entries(SPACE_AGGREGATION_OPTIONS).map(([key, value]) => ({
							type: SelectItemKind.Item,
							value: key,
							label: value,
						}))}
					/>
				</div>
				<Combobox
					multiple
					width="100%"
					placeholder="Search for attributes..."
					searchInputProps={{ placeholder: 'Search for attributes...' }}
					value={currentMetricInspectionOptions.spaceAggregationLabels}
					onChange={(value): void => {
						dispatchMetricInspectionOptions({
							type: 'SET_SPACE_AGGREGATION_LABELS',
							payload: value,
						});
					}}
					disabled={inspectionStep === InspectionStep.TIME_AGGREGATION}
					disabledTooltip="Select a temporal aggregation first"
					items={spaceAggregationLabels.map((label) => ({
						type: ComboboxItemKind.Item,
						value: label,
						label,
					}))}
				/>
			</div>
		</div>
	);
}

export default MetricSpaceAggregation;
