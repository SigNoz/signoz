import { useMemo } from 'react';
import { getActiveBuilder } from 'lib/query/builderSlot';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Button } from '@signozhq/ui/button';
import { Typography } from '@signozhq/ui/typography';
import WarningPopover from 'components/WarningPopover/WarningPopover';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { DraftingCompass, Plus, Sigma } from '@signozhq/icons';
import BetaTag from 'periscope/components/BetaTag/BetaTag';

import './QueryFooter.styles.scss';

function TraceOperatorSection({
	addTraceOperator,
}: {
	addTraceOperator?: () => void;
}): JSX.Element {
	const { currentQuery, panelType } = useQueryBuilder();
	const activeBuilder = getActiveBuilder(currentQuery);

	const showTraceOperatorWarning = useMemo(() => {
		const isRawQueryPanel =
			panelType === PANEL_TYPES.LIST || panelType === PANEL_TYPES.TRACE;
		const hasMultipleQueries = activeBuilder.queryData.length > 1;
		const hasTraceOperator =
			activeBuilder.queryTraceOperator &&
			activeBuilder.queryTraceOperator.length > 0;
		return isRawQueryPanel && hasMultipleQueries && !hasTraceOperator;
	}, [activeBuilder.queryData, activeBuilder.queryTraceOperator, panelType]);

	const traceOperatorWarning = useMemo(() => {
		if (activeBuilder.queryData.length === 0) {
			return '';
		}
		const firstQuery = activeBuilder.queryData[0];
		return `Currently, you are only seeing results from query ${firstQuery.queryName}. Add a trace operator to combine results of multiple queries.`;
	}, [activeBuilder.queryData]);
	return (
		<div className="qb-trace-operator-button-container">
			<Tooltip
				title={
					<div style={{ textAlign: 'center' }}>
						Add Trace Matching
						<span style={{ textDecoration: 'underline' }}>
							<Typography.Link
								variant="paragraph"
								size="base"
								weight="regular"
								textOverflow="wrap"
								href="https://signoz.io/docs/querying/multi-query-analysis/#trace-matching"
								target="_blank"
							>
								{' '}
								<br />
								Learn more
							</Typography.Link>
						</span>
					</div>
				}
			>
				<Button
					variant="outlined"
					color="secondary"
					size="md"
					testId="add-trace-operator-button"
					prefix={<DraftingCompass size={16} />}
					onClick={(): void => addTraceOperator?.()}
				>
					<div className="qb-trace-operator-button-container-text">
						Add Trace Matching
						<BetaTag />
					</div>
				</Button>
			</Tooltip>
			{showTraceOperatorWarning && (
				<WarningPopover message={traceOperatorWarning} />
			)}
		</div>
	);
}

export default function QueryFooter({
	addNewBuilderQuery,
	addNewFormula,
	addTraceOperator,
	showAddQuery = true,
	showAddFormula = true,
	showAddTraceOperator = false,
	isAddQueryDisabled = false,
	addQueryDisabledReason,
	isAddFormulaDisabled = false,
	addFormulaDisabledReason,
}: {
	addNewBuilderQuery: () => void;
	addNewFormula: () => void;
	addTraceOperator?: () => void;
	showAddTraceOperator: boolean;
	showAddQuery?: boolean;
	showAddFormula?: boolean;
	isAddQueryDisabled?: boolean;
	addQueryDisabledReason?: string;
	isAddFormulaDisabled?: boolean;
	addFormulaDisabledReason?: string;
}): JSX.Element {
	return (
		<div className="qb-footer">
			<div className="qb-footer-container">
				{showAddQuery && (
					<div className="qb-add-new-query">
						<div className="qb-add-new-query-button">
							<Tooltip
								title={
									addQueryDisabledReason ?? (
										<div style={{ textAlign: 'center' }}>Add New Query</div>
									)
								}
							>
								<Button
									variant="outlined"
									color="secondary"
									size="md"
									testId="add-new-query-button"
									icon
									aria-label="Add New Query"
									onClick={addNewBuilderQuery}
									disabled={isAddQueryDisabled}
									disabledTooltip={undefined}
								>
									<Plus size={16} />
								</Button>
							</Tooltip>
						</div>
					</div>
				)}

				{showAddFormula && (
					<div className="qb-add-formula">
						<Tooltip
							title={
								addFormulaDisabledReason ?? (
									<div style={{ textAlign: 'center' }}>
										Add New Formula
										<span style={{ textDecoration: 'underline' }}>
											<Typography.Link
												variant="paragraph"
												size="base"
												weight="regular"
												textOverflow="wrap"
												href="https://signoz.io/docs/querying/multi-query-analysis/#advanced-comparisons"
												target="_blank"
											>
												{' '}
												<br />
												Learn more
											</Typography.Link>
										</span>
									</div>
								)
							}
						>
							<Button
								variant="outlined"
								color="secondary"
								size="md"
								testId="add-formula-button"
								prefix={<Sigma size={16} />}
								onClick={addNewFormula}
								disabled={isAddFormulaDisabled}
								disabledTooltip={undefined}
							>
								Add Formula
							</Button>
						</Tooltip>
					</div>
				)}
				{showAddTraceOperator && (
					<TraceOperatorSection addTraceOperator={addTraceOperator} />
				)}
			</div>
		</div>
	);
}
