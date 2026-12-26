import { Select, SelectItemKind } from '@signozhq/ui/select';
import { Skeleton } from '@signozhq/ui/skeleton';
import { Checkbox } from '@signozhq/ui/checkbox';
import { Button } from '@signozhq/ui/button';
import { Typography } from '@signozhq/ui/typography';
import { Input } from '@signozhq/ui/input';
import cx from 'classnames';
import { getYAxisFormattedValue } from 'components/Graph/yAxisConfig';
import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';
import dayjs from 'dayjs';
import { Check, ChevronDown, Loader, Plus } from '@signozhq/icons';
import { SpanV3 } from 'types/api/trace/getTraceV3';

import { UseSpanPercentileReturn } from './useSpanPercentile';

import styles from './SpanPercentilePanel.module.scss';

const DEFAULT_RESOURCE_ATTRIBUTES = {
	serviceName: 'service.name',
	name: 'name',
};

const timerangeOptions = [1, 2, 4, 6, 12, 24].map((hours) => ({
	label: `${hours}h`,
	value: hours,
}));

interface SpanPercentilePanelProps {
	selectedSpan: SpanV3;
	percentile: UseSpanPercentileReturn;
}

function SpanPercentilePanel({
	selectedSpan,
	percentile,
}: SpanPercentilePanelProps): JSX.Element | null {
	const {
		isOpen,
		toggleOpen,
		isError,
		loading,
		spanPercentileData,
		selectedTimeRange,
		setSelectedTimeRange,
		showResourceAttributesSelector,
		toggleResourceAttributesSelector,
		resourceAttributesSearchQuery,
		setResourceAttributesSearchQuery,
		spanResourceAttributes,
		handleResourceAttributeChange,
		resourceAttributesSelectorRef,
		isLoadingData,
		isFetchingData,
	} = percentile;

	if (!isOpen || isError) {
		return null;
	}

	return (
		<div className={styles.root}>
			<div className={styles.header}>
				<Button
					size="md"
					variant="link"
					color="secondary"
					onClick={toggleOpen}
					prefix={<ChevronDown size={16} />}
				>
					Span Percentile
				</Button>

				<Button
					aria-label="Toggle resource attributes"
					variant="link"
					color="secondary"
					size="sm"
					icon
					onClick={toggleResourceAttributesSelector}
				>
					{showResourceAttributesSelector ? <Check size={16} /> : <Plus size={16} />}
				</Button>
			</div>

			{showResourceAttributesSelector && (
				<div
					className={styles.resourceSelector}
					ref={resourceAttributesSelectorRef}
				>
					<div className={styles.resourceSelectorHeader}>
						<Input
							placeholder="Search resource attributes"
							variant="unstyled"
							value={resourceAttributesSearchQuery}
							onChange={(e): void =>
								setResourceAttributesSearchQuery(e.target.value as string)
							}
						/>
					</div>
					<div className={styles.resourceSelectorItems}>
						{spanResourceAttributes
							.filter((attr) =>
								attr.key
									.toLowerCase()
									.includes(resourceAttributesSearchQuery.toLowerCase()),
							)
							.map((attr) => (
								<div className={styles.resourceSelectorItem} key={attr.key}>
									<Checkbox
										color="primary"
										disabledTooltip="This attribute is always included"
										value={attr.isSelected}
										onChange={(checked): void => {
											handleResourceAttributeChange(
												attr.key,
												attr.value,
												checked === true,
											);
										}}
										disabled={
											attr.key === DEFAULT_RESOURCE_ATTRIBUTES.serviceName ||
											attr.key === DEFAULT_RESOURCE_ATTRIBUTES.name
										}
									>
										<div className={styles.resourceSelectorItemValue}>{attr.key}</div>
									</Checkbox>
								</div>
							))}
					</div>
				</div>
			)}

			<div className={styles.content}>
				<Typography
					variant="paragraph"
					size="base"
					weight="regular"
					color="inherit"
					as="span"
					textOverflow="wrap"
				>
					This span duration is{' '}
					{!loading && spanPercentileData ? (
						<span className={styles.contentHighlight}>
							p{Math.floor(spanPercentileData.percentile || 0)}
						</span>
					) : (
						<span className={styles.contentLoader}>
							<Loader size={12} className="animate-spin" />
						</span>
					)}{' '}
					out of the distribution for this resource evaluated for {selectedTimeRange}{' '}
					hour(s) since the span start time.
				</Typography>

				<div className={styles.timerange}>
					<Select
						placeholder="Select timerange"
						width="100%"
						value={String(selectedTimeRange)}
						displayValue={(): string =>
							`${selectedTimeRange}h : ${dayjs(selectedSpan.timestamp)
								.subtract(selectedTimeRange, 'hour')
								.format(DATE_TIME_FORMATS.TIME_SPAN_PERCENTILE)} - ${dayjs(
								selectedSpan.timestamp,
							).format(DATE_TIME_FORMATS.TIME_SPAN_PERCENTILE)}`
						}
						onChange={(value): void => {
							setSelectedTimeRange(Number(value));
						}}
						items={timerangeOptions.map((option) => ({
							type: SelectItemKind.Item,
							label: option.label,
							value: String(option.value),
						}))}
					/>
				</div>

				<div>
					<div className={styles.tableHeader}>
						<Typography
							variant="uppercase"
							size="small"
							weight="medium"
							color="main"
							as="span"
							textOverflow="wrap"
						>
							Percentile
						</Typography>
						<Typography
							variant="uppercase"
							size="small"
							weight="medium"
							color="main"
							as="span"
							textOverflow="wrap"
						>
							Duration
						</Typography>
					</div>

					<div className={styles.tableRows}>
						{isLoadingData || isFetchingData ? (
							<Skeleton
								active
								title={{ width: '100%' }}
								paragraph={{ rows: 3, width: '100%' }}
							/>
						) : (
							<>
								{Object.entries(spanPercentileData?.percentiles || {}).map(
									([pKey, pDuration]) => (
										<div className={styles.tableRow} key={pKey}>
											<span className={styles.tableRowKey}>
												<Typography
													variant="paragraph"
													size="small"
													weight="medium"
													color="inherit"
													as="span"
													textOverflow="wrap"
												>
													{pKey}
												</Typography>
											</span>
											<div className={styles.tableRowDash} />
											<span className={styles.tableRowValue}>
												<Typography
													variant="paragraph"
													size="small"
													weight="regular"
													color="inherit"
													as="span"
													textOverflow="wrap"
												>
													{getYAxisFormattedValue(`${pDuration / 1000000}`, 'ms')}
												</Typography>
											</span>
										</div>
									),
								)}

								<div className={cx(styles.tableRow, styles.isCurrent)}>
									<span className={styles.tableRowKey}>
										<Typography
											variant="paragraph"
											size="small"
											weight="medium"
											color="inherit"
											as="span"
											textOverflow="wrap"
										>
											p{Math.floor(spanPercentileData?.percentile || 0)}
										</Typography>
									</span>
									<div className={styles.tableRowDash} />
									<span className={styles.tableRowValue}>
										<Typography
											variant="paragraph"
											size="small"
											weight="regular"
											color="inherit"
											as="span"
											textOverflow="wrap"
										>
											(this span){' '}
											{getYAxisFormattedValue(
												`${selectedSpan.duration_nano / 1000000}`,
												'ms',
											)}
										</Typography>
									</span>
								</div>
							</>
						)}
					</div>
				</div>
			</div>
		</div>
	);
}

export default SpanPercentilePanel;
