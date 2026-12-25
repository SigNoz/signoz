import { useCallback, useMemo, useRef, useState } from 'react';
import { useCopyToClipboard } from 'react-use';
import { Button } from '@signozhq/ui/button';
import { Collapse } from '@signozhq/ui/collapse';
import { Dropdown } from '@signozhq/ui/dropdown';
import { Input } from '@signozhq/ui/input';
import { Spinner } from '@signozhq/ui/spinner';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Typography } from '@signozhq/ui/typography';
import logEvent from 'api/common/logEvent';
import { useGetMetricAttributes } from 'api/generated/services/metrics';
import {
	Check,
	Copy,
	Info,
	Search,
	SquareArrowOutUpRight,
} from '@signozhq/icons';

import { PANEL_TYPES } from '../../../constants/queryBuilder';
import ROUTES from '../../../constants/routes';
import { useHandleExplorerTabChange } from '../../../hooks/useHandleExplorerTabChange';
import { MetricsExplorerEventKeys, MetricsExplorerEvents } from '../events';
import {
	AllAttributesEmptyText,
	AllAttributesValue,
} from './AllAttributesValue';
import { AllAttributesProps } from './types';
import { getMetricDetailsQuery } from './utils';

const COPY_FEEDBACK_DURATION_MS = 1500;

function AllAttributes({
	metricName,
	metricType,
	isMonotonic,
	temporality,
	minTime,
	maxTime,
}: AllAttributesProps): JSX.Element {
	const [searchString, setSearchString] = useState('');
	const [copiedKey, setCopiedKey] = useState<string | null>(null);
	const [, copyToClipboard] = useCopyToClipboard();
	const copyTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

	const {
		data: attributesData,
		isLoading: isLoadingAttributes,
		isError: isErrorAttributes,
		refetch: refetchAttributes,
	} = useGetMetricAttributes({
		metricName,
		start: minTime ? Math.floor(minTime / 1000000) : undefined,
		end: maxTime ? Math.floor(maxTime / 1000000) : undefined,
	});

	const attributes = useMemo(
		() => attributesData?.data.attributes ?? [],
		[attributesData],
	);

	const { handleExplorerTabChange } = useHandleExplorerTabChange();

	const goToMetricsExplorerwithAppliedSpaceAggregation = useCallback(
		(groupBy: string, valueCount?: number) => {
			const limit = valueCount && valueCount > 250 ? 100 : undefined;
			const compositeQuery = getMetricDetailsQuery(
				metricName,
				metricType,
				undefined,
				groupBy,
				limit,
				isMonotonic,
				temporality,
			);
			handleExplorerTabChange(
				PANEL_TYPES.TIME_SERIES,
				{
					query: compositeQuery,
				},
				ROUTES.METRICS_EXPLORER_EXPLORER,
				true,
			);
			void logEvent(MetricsExplorerEvents.OpenInExplorerClicked, {
				[MetricsExplorerEventKeys.MetricName]: metricName,
				[MetricsExplorerEventKeys.Tab]: 'summary',
				[MetricsExplorerEventKeys.Modal]: 'metric-details',
				[MetricsExplorerEventKeys.AttributeKey]: groupBy,
			});
		},
		[metricName, metricType, isMonotonic, temporality, handleExplorerTabChange],
	);

	const goToMetricsExploreWithAppliedAttribute = useCallback(
		(key: string, value: string) => {
			const compositeQuery = getMetricDetailsQuery(
				metricName,
				metricType,
				{ key, value },
				undefined,
				undefined,
				isMonotonic,
				temporality,
			);
			handleExplorerTabChange(
				PANEL_TYPES.TIME_SERIES,
				{
					query: compositeQuery,
				},
				ROUTES.METRICS_EXPLORER_EXPLORER,
				true,
			);
			void logEvent(MetricsExplorerEvents.OpenInExplorerClicked, {
				[MetricsExplorerEventKeys.MetricName]: metricName,
				[MetricsExplorerEventKeys.Tab]: 'summary',
				[MetricsExplorerEventKeys.Modal]: 'metric-details',
				[MetricsExplorerEventKeys.AttributeKey]: key,
				[MetricsExplorerEventKeys.AttributeValue]: value,
			});
		},
		[metricName, metricType, isMonotonic, temporality, handleExplorerTabChange],
	);

	const copyKey = useCallback(
		(attributeKey: string): void => {
			copyToClipboard(attributeKey);
			setCopiedKey(attributeKey);
			clearTimeout(copyTimerRef.current);
			copyTimerRef.current = setTimeout(() => {
				setCopiedKey(null);
			}, COPY_FEEDBACK_DURATION_MS);
		},
		[copyToClipboard],
	);

	const filteredAttributes = useMemo(
		() =>
			attributes.filter(
				(attribute) =>
					attribute.key.toLowerCase().includes(searchString.toLowerCase()) ||
					attribute.values?.some((value) =>
						value.toLowerCase().includes(searchString.toLowerCase()),
					),
			),
		[attributes, searchString],
	);

	const renderRows = (): JSX.Element[] =>
		filteredAttributes.map((attribute) => (
			<tr key={attribute.key} data-row-key={attribute.key}>
				<td className="metric-metadata-key">
					<div className="all-attributes-key">
						<Dropdown
							nativeButton
							side="right"
							align="center"
							items={[
								{
									type: 'item',
									prefix: <SquareArrowOutUpRight size={14} />,
									label: 'Open in Metric Explorer',
									value: 'open-in-explorer',
									onClick: (): void =>
										goToMetricsExplorerwithAppliedSpaceAggregation(
											attribute.key,
											attribute.valueCount,
										),
								},
								{
									type: 'item',
									prefix: <Copy size={14} />,
									label: 'Copy Key',
									value: 'copy-key',
									onClick: (): void => copyKey(attribute.key),
								},
							]}
						>
							<Button
								variant="ghost"
								color="secondary"
								size="sm"
								maxWidth="100%"
								testId={`attribute-key-${attribute.key}`}
							>
								<Typography
									variant="code"
									size="base"
									weight="regular"
									color="primary"
									as="span"
									display="block"
									textOverflow="ellipsis"
								>
									{attribute.key}
								</Typography>
							</Button>
						</Dropdown>
						{copiedKey === attribute.key && (
							<span className="copy-feedback">
								<Check size={12} />
							</span>
						)}
						<Typography
							variant="code"
							size="base"
							weight="regular"
							color="secondary"
							as="span"
							textOverflow="wrap"
						>
							{attribute.valueCount}
						</Typography>
					</div>
				</td>
				<td className="metric-metadata-value">
					<AllAttributesValue
						filterKey={attribute.key}
						filterValue={attribute.values ?? []}
						goToMetricsExploreWithAppliedAttribute={
							goToMetricsExploreWithAppliedAttribute
						}
					/>
				</td>
			</tr>
		));

	const renderContent = (): JSX.Element => {
		if (isLoadingAttributes) {
			return (
				<div className="metrics-accordion-loading-state">
					<output aria-label="Loading">
						<Spinner size={20} />
					</output>
				</div>
			);
		}
		if (filteredAttributes.length === 0) {
			return (
				<div className="all-attributes-empty">
					<AllAttributesEmptyText
						isErrorAttributes={isErrorAttributes}
						refetchAttributes={refetchAttributes}
					/>
				</div>
			);
		}
		return (
			<table className="metrics-accordion-table">
				<tbody>{renderRows()}</tbody>
			</table>
		);
	};

	return (
		<div className="metrics-accordion">
			<Collapse
				variant="outlined"
				size="sm"
				noContentPadding
				defaultExpanded
				title={
					<span className="all-attributes-header-title">
						All Attributes
						<Tooltip title="Showing attributes for the selected time range">
							<span>
								<Info size={14} />
							</span>
						</Tooltip>
					</span>
				}
				headerSuffix={
					<div className="all-attributes-search-input">
						<Input
							testId="all-attributes-search"
							placeholder="Search"
							value={searchString}
							suffix={<Search size={12} />}
							onChange={(e): void => {
								setSearchString(e.target.value);
							}}
							disabled={isLoadingAttributes || isErrorAttributes}
							disabledTooltip={undefined}
						/>
					</div>
				}
			>
				<div className="all-attributes-content" data-testid="all-attributes-table">
					{renderContent()}
				</div>
			</Collapse>
		</div>
	);
}

export default AllAttributes;
