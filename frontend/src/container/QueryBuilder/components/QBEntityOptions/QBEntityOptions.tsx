import { Tooltip } from '@signozhq/ui/tooltip';
import { Button } from '@signozhq/ui/button';
import Col from 'periscope/components/Col/Col';
import { TelemetrytypesSignalDTO } from 'api/generated/services/sigNoz.schemas';
import cx from 'classnames';
import { isFunction } from 'lodash-es';
import noop from 'lodash-es/noop';
import {
	ChevronDown,
	ChevronRight,
	Copy,
	Eye,
	EyeOff,
	Trash2,
} from '@signozhq/icons';
import { IBuilderQuery } from 'types/api/queryBuilder/queryBuilderData';
import { QueryFunction } from 'types/api/v5/queryRange';
import { DataSource } from 'types/common/queryBuilder';

import { DataSourceDropdown } from '..';
import QueryFunctions from '../QueryFunctions/QueryFunctions';

import './QBEntityOptions.styles.scss';

interface QBEntityOptionsProps {
	query?: IBuilderQuery;
	isMetricsDataSource?: boolean;
	showFunctions?: boolean;
	areFunctionsDisabled?: boolean;
	functionsDisabledReason?: string;
	isCollapsed: boolean;
	entityType: string;
	entityData: any;
	onDelete?: () => void;
	onCloneQuery?: (type: string, query: IBuilderQuery) => void;
	onToggleVisibility: () => void;
	onCollapseEntity: () => void;
	onQueryFunctionsUpdates?: (functions: QueryFunction[]) => void;
	showDeleteButton?: boolean;
	showCloneOption?: boolean;
	isRawQuery?: boolean;
	allowedDataSources?: TelemetrytypesSignalDTO[];
	index?: number;
	showTraceOperator?: boolean;
	hasTraceOperator?: boolean;
	queryVariant?: 'dropdown' | 'static';
	onChangeDataSource?: (value: DataSource) => void;
}

// eslint-disable-next-line sonarjs/cognitive-complexity
export default function QBEntityOptions({
	query,
	isMetricsDataSource,
	isCollapsed,
	showFunctions,
	areFunctionsDisabled,
	functionsDisabledReason,
	entityType,
	entityData,
	onToggleVisibility,
	onCollapseEntity,
	onQueryFunctionsUpdates,
	isRawQuery,
	allowedDataSources,
	onDelete,
	showDeleteButton,
	showCloneOption,
	onCloneQuery,
	index,
	queryVariant,
	showTraceOperator = false,
	onChangeDataSource,
}: QBEntityOptionsProps): JSX.Element {
	const handleCloneEntity = (): void => {
		if (isFunction(onCloneQuery)) {
			onCloneQuery(entityType, entityData);
		}
	};

	const isLogsDataSource = query?.dataSource === DataSource.LOGS;

	return (
		<Col span={24}>
			<div className="qb-entity-options">
				<div className="left-col-items">
					<div className="options">
						<div className="options-group">
							<Tooltip title={isCollapsed ? 'Uncollapse' : 'Collapse'}>
								<Button
									variant="outlined"
									color="secondary"
									size="md"
									icon
									aria-label={isCollapsed ? 'Uncollapse' : 'Collapse'}
									onClick={onCollapseEntity}
									testId="qb-entity-collapse"
								>
									{isCollapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
								</Button>
							</Tooltip>
							<Tooltip title={entityData.disabled ? 'Show' : 'Hide'}>
								<Button
									variant="outlined"
									color="secondary"
									size="md"
									icon
									aria-label={entityData.disabled ? 'Show' : 'Hide'}
									onClick={onToggleVisibility}
									disabled={isRawQuery && !showTraceOperator}
									disabledTooltip={undefined}
									testId="qb-entity-visibility"
								>
									{entityData.disabled ? <EyeOff size={16} /> : <Eye size={16} />}
								</Button>
							</Tooltip>

							{entityType === 'query' && showCloneOption && (
								<Tooltip title={`Clone Query ${entityData.queryName}`}>
									<Button
										icon
										variant="outlined"
										color="secondary"
										size="md"
										aria-label={`Clone Query ${entityData.queryName}`}
										onClick={handleCloneEntity}
										testId="qb-entity-clone"
									>
										<Copy size={14} />
									</Button>
								</Tooltip>
							)}

							<span
								className={cx(
									'entity-name',
									entityType === 'query' ? 'query-name' : 'formula-name',
								)}
								data-testid="qb-entity-name"
							>
								{entityData.queryName}
							</span>

							{queryVariant === 'dropdown' && (
								<div className="query-data-source">
									<DataSourceDropdown
										onChange={(value): void => {
											if (onChangeDataSource) {
												onChangeDataSource(value);
											}
										}}
										data-testid={`query-data-source-selector-${index}`}
										value={query?.dataSource || DataSource.METRICS}
										allowedDataSources={allowedDataSources}
									/>
								</div>
							)}

							{showFunctions &&
								!isRawQuery &&
								(isMetricsDataSource || isLogsDataSource) &&
								query &&
								onQueryFunctionsUpdates && (
									<Tooltip title={functionsDisabledReason}>
										<div
											className={cx('query-functions-container', {
												'query-functions-container--disabled': areFunctionsDisabled,
											})}
											aria-disabled={areFunctionsDisabled}
										>
											<QueryFunctions
												query={query}
												queryFunctions={query.functions || []}
												key={query.functions?.toString()}
												onChange={onQueryFunctionsUpdates}
												maxFunctions={isLogsDataSource ? 1 : 3}
											/>
										</div>
									</Tooltip>
								)}
						</div>
					</div>

					{isCollapsed && (
						<div className="title">
							<span className="entityType"> {entityType} </span> -{' '}
							<span className="entityData"> {entityData.queryName} </span>
						</div>
					)}
				</div>

				{showDeleteButton && !isRawQuery && (
					<Button
						icon
						variant="ghost"
						color="secondary"
						size="md"
						aria-label={`Delete ${entityType}`}
						onClick={onDelete}
						testId="qb-entity-delete"
					>
						<Trash2 size={14} />
					</Button>
				)}
			</div>
		</Col>
	);
}

QBEntityOptions.defaultProps = {
	isRawQuery: false,
	allowedDataSources: undefined,
	query: undefined,
	isMetricsDataSource: false,
	onQueryFunctionsUpdates: undefined,
	showFunctions: false,
	areFunctionsDisabled: false,
	functionsDisabledReason: undefined,
	onCloneQuery: noop,
	index: 0,
	onDelete: noop,
	showDeleteButton: false,
	showCloneOption: true,
	queryVariant: 'static',
	onChangeDataSource: noop,
	hasTraceOperator: false,
	showTraceOperator: false,
};
