import { Button } from '@signozhq/ui/button';
import { Pagination } from '@signozhq/ui/pagination';
import { Typography } from '@signozhq/ui/typography';
import {
	useGetMetricReductionRuleStats,
	useListMetricReductionRules,
} from 'api/generated/services/metrics';
import {
	ListMetricReductionRulesParams,
	MetricreductionruletypesGettableReductionRuleDTO,
	MetricreductionruletypesOrderDTO,
	MetricreductionruletypesReductionRuleOrderByDTO,
} from 'api/generated/services/sigNoz.schemas';
import TanStackTable, {
	type SortState,
	type TableColumnDef,
} from 'components/TanStackTableView';
import dayjs from 'dayjs';
import { useVolumeControlFeatureGate } from 'hooks/metricsExplorer/useVolumeControlFeatureGate';
import useDebounce from 'hooks/useDebounce';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { useMetricAssistantPath } from '../../../useMetricAssistantPath';
import { formatCompact } from '../../configUtils';
import { getLabelVerb, getMatchTypeLabel } from '../../ruleUtils';
import VolumeControlBadge from '../VolumeControlBadge';
import VolumeControlChart from '../VolumeControlChart/VolumeControlChart';
import VolumeControlConfigDrawer from '../VolumeControlConfigDrawer/VolumeControlConfigDrawer';
import VolumeControlHeader from './VolumeControlHeader/VolumeControlHeader';
import VolumeControlStats from './VolumeControlStats/VolumeControlStats';
import styles from './VolumeControlTab.module.scss';
import VolumeControlToolbar from './VolumeControlToolbar/VolumeControlToolbar';

const OrderBy = MetricreductionruletypesReductionRuleOrderByDTO;
const SortOrder = MetricreductionruletypesOrderDTO;
const DEFAULT_PAGE_SIZE = 10;

const STATIC_COLUMN = {
	enableMove: false,
	enableResize: false,
	enableRemove: false,
	canBeHidden: false,
} as const;

type VolumeControlTableParams = Required<
	Omit<ListMetricReductionRulesParams, 'metricName'>
>;

const DEFAULT_PARAMS: VolumeControlTableParams = {
	orderBy: OrderBy.ingested_volume,
	order: SortOrder.desc,
	search: '',
	offset: 0,
	limit: DEFAULT_PAGE_SIZE,
};

function VolumeControlTab(): JSX.Element {
	const { isVolumeControlEnabled, canManageVolumeControl } =
		useVolumeControlFeatureGate();
	const [selectedRule, setSelectedRule] =
		useState<MetricreductionruletypesGettableReductionRuleDTO | null>(null);
	useMetricAssistantPath(selectedRule?.metricName ?? null);
	const [params, setParams] = useState<VolumeControlTableParams>(DEFAULT_PARAMS);

	const [searchInput, setSearchInput] = useState('');
	const debouncedSearch = useDebounce(searchInput, 400);
	useEffect(() => {
		setParams((prev) =>
			prev.search === debouncedSearch
				? prev
				: { ...prev, search: debouncedSearch, offset: 0 },
		);
	}, [debouncedSearch]);

	const {
		data,
		isLoading,
		isError: isListError,
	} = useListMetricReductionRules(params, {
		query: { enabled: isVolumeControlEnabled },
	});

	const {
		data: statsData,
		isLoading: isStatsLoading,
		isFetching: isStatsFetching,
		isError: isStatsError,
	} = useGetMetricReductionRuleStats({
		query: { enabled: isVolumeControlEnabled },
	});
	const stats = statsData?.data;

	const rules = data?.data.rules ?? [];
	const total = data?.data.total ?? 0;

	const columns: TableColumnDef<MetricreductionruletypesGettableReductionRuleDTO>[] =
		useMemo(
			() => [
				{
					...STATIC_COLUMN,
					header: 'METRIC',
					id: OrderBy.metric,
					width: { min: 240 },
					enableSort: true,
					cell: ({ row }): JSX.Element => (
						<Typography
							variant="code"
							size="small"
							weight="regular"
							color="inherit"
							as="span"
							textOverflow="visible"
						>
							{row.metricName}
						</Typography>
					),
				},
				{
					...STATIC_COLUMN,
					header: 'STATUS',
					id: 'status',
					width: { fixed: 130 },
					cell: ({ row: rule }): JSX.Element => <VolumeControlBadge rule={rule} />,
				},
				{
					...STATIC_COLUMN,
					header: 'MODE',
					id: 'mode',
					width: { fixed: 110 },
					cell: ({ row: rule }): JSX.Element => (
						<Typography
							variant="paragraph"
							size="small"
							weight="regular"
							color="inherit"
							as="span"
							textOverflow="visible"
						>
							{getMatchTypeLabel(rule.matchType)}
						</Typography>
					),
				},
				{
					...STATIC_COLUMN,
					header: 'ATTRIBUTES',
					id: 'attributes',
					cell: ({ row: rule }): JSX.Element => (
						<div className={styles.attributesCell}>
							<Typography
								variant="code"
								size="small"
								weight="regular"
								color="secondary"
								as="span"
								textOverflow="wrap"
							>
								{`${getLabelVerb(rule.matchType)} ${(rule.labels ?? []).join(', ') || '—'}`}
							</Typography>
						</div>
					),
				},
				{
					...STATIC_COLUMN,
					header: (): JSX.Element => (
						<>
							INGESTED{' '}
							<Typography
								variant="paragraph"
								size="small"
								weight="regular"
								color="secondary"
								as="span"
								textOverflow="wrap"
							>
								(1h)
							</Typography>
						</>
					),
					id: OrderBy.ingested_volume,
					width: { fixed: 140 },
					enableSort: true,
					cell: ({ row: rule }): JSX.Element => (
						<div className={styles.volumeCell}>
							<Typography
								variant="paragraph"
								size="small"
								weight="regular"
								color="inherit"
								as="span"
								textOverflow="wrap"
							>
								{formatCompact(rule.ingestedSeries)}{' '}
								<Typography
									variant="paragraph"
									size="small"
									weight="regular"
									color="secondary"
									as="span"
									textOverflow="wrap"
								>
									series
								</Typography>
							</Typography>
							<Typography
								variant="paragraph"
								size="small"
								weight="regular"
								color="secondary"
								as="span"
								textOverflow="wrap"
							>
								{formatCompact(rule.ingestedSamples)} samples
							</Typography>
						</div>
					),
				},
				{
					...STATIC_COLUMN,
					header: (): JSX.Element => (
						<>
							RETAINED{' '}
							<Typography
								variant="paragraph"
								size="small"
								weight="regular"
								color="secondary"
								as="span"
								textOverflow="wrap"
							>
								(1h)
							</Typography>
						</>
					),
					id: OrderBy.reduced_volume,
					width: { fixed: 130 },
					enableSort: true,
					cell: ({ row: rule }): JSX.Element => (
						<div className={styles.volumeCell}>
							<Typography
								variant="paragraph"
								size="small"
								weight="regular"
								color="inherit"
								as="span"
								textOverflow="wrap"
							>
								{formatCompact(rule.retainedSeries)}{' '}
								<Typography
									variant="paragraph"
									size="small"
									weight="regular"
									color="secondary"
									as="span"
									textOverflow="wrap"
								>
									series
								</Typography>
							</Typography>
							<Typography
								variant="paragraph"
								size="small"
								weight="regular"
								color="secondary"
								as="span"
								textOverflow="wrap"
							>
								{formatCompact(rule.retainedSamples)} samples
							</Typography>
						</div>
					),
				},
				{
					...STATIC_COLUMN,
					id: 'change',
					header: 'CHANGE',
					width: { fixed: 140 },
					cell: ({ row: rule }): JSX.Element => {
						const seriesReduction =
							rule.ingestedSeries > 0
								? (1 - rule.retainedSeries / rule.ingestedSeries) * 100
								: 0;
						const samplesReduction =
							rule.ingestedSamples > 0
								? (1 - rule.retainedSamples / rule.ingestedSamples) * 100
								: 0;
						const seriesLabel =
							seriesReduction > 0 ? `−${Math.round(seriesReduction)}%` : '0%';
						const samplesLabel =
							samplesReduction > 0 ? `−${Math.round(samplesReduction)}%` : '0%';
						if (seriesReduction <= 0 && samplesReduction <= 0) {
							return (
								<Typography
									variant="paragraph"
									size="small"
									weight="regular"
									color="secondary"
									as="span"
									textOverflow="wrap"
								>
									—
								</Typography>
							);
						}
						return (
							<div className={styles.volumeCell}>
								<Typography
									variant="paragraph"
									size="small"
									weight="bold"
									color="success"
									as="span"
									textOverflow="wrap"
								>
									<span className="translate-safe">{seriesLabel}</span>{' '}
									<Typography
										variant="paragraph"
										size="small"
										weight="regular"
										color="secondary"
										as="span"
										textOverflow="wrap"
									>
										series
									</Typography>
								</Typography>
								<Typography
									variant="paragraph"
									size="small"
									weight="regular"
									color="secondary"
									as="span"
									textOverflow="wrap"
								>
									{`${samplesLabel} samples`}
								</Typography>
							</div>
						);
					},
				},
				{
					...STATIC_COLUMN,
					header: 'LAST CONFIGURED',
					id: OrderBy.last_updated,
					width: { fixed: 200 },
					enableSort: true,
					cell: ({ row: rule }): JSX.Element => {
						const updatedAt = dayjs(rule.updatedAt).format('MMM D, YYYY · h:mm A');
						const updatedBy = rule.updatedBy ? ` · ${rule.updatedBy}` : '';
						return (
							<Typography
								variant="paragraph"
								size="small"
								weight="regular"
								color="secondary"
								as="span"
								textOverflow="wrap"
							>
								{`${updatedAt}${updatedBy}`}
							</Typography>
						);
					},
				},
				...(canManageVolumeControl
					? ([
							{
								...STATIC_COLUMN,
								header: '',
								id: 'action',
								width: { fixed: 110 },
								cell: ({ row: rule }): JSX.Element => (
									<Button
										size="md"
										variant="ghost"
										color="secondary"
										onClick={(): void => setSelectedRule(rule)}
										testId={`volume-control-manage-${rule.metricName}`}
									>
										Manage
									</Button>
								),
							},
						] satisfies TableColumnDef<MetricreductionruletypesGettableReductionRuleDTO>[])
					: []),
			],
			[canManageVolumeControl],
		);

	const handleSort = useCallback((sort: SortState | null): void => {
		const orderBy = Object.values(OrderBy).find(
			(value) => value === sort?.columnName,
		);
		setParams((prev) => ({
			...prev,
			orderBy: orderBy ?? DEFAULT_PARAMS.orderBy,
			order: sort?.order === 'desc' ? SortOrder.desc : SortOrder.asc,
			offset: 0,
		}));
	}, []);

	const handlePageChange = useCallback((page: number): void => {
		setParams((prev) => ({ ...prev, offset: (page - 1) * prev.limit }));
	}, []);

	if (!isVolumeControlEnabled) {
		return (
			<div className={styles.unavailable} data-testid="volume-control-unavailable">
				<Typography
					variant="paragraph"
					size="base"
					weight="regular"
					color="secondary"
					as="span"
					textOverflow="wrap"
				>
					Volume control is available on enterprise and cloud plans.
				</Typography>
			</div>
		);
	}

	return (
		<div className={styles.tab} data-testid="volume-control-tab">
			<VolumeControlHeader />

			<VolumeControlStats
				activeRules={total}
				ingestedSeries={stats?.ingestedSeries ?? 0}
				retainedSeries={stats?.retainedSeries ?? 0}
				ingestedSamples={stats?.ingestedSamples ?? 0}
				retainedSamples={stats?.retainedSamples ?? 0}
				estimatedMonthlySavingsUsd={stats?.estimatedMonthlySavingsUsd ?? 0}
				isLoading={isStatsLoading || isStatsFetching}
				isError={isStatsError}
			/>

			<VolumeControlChart enabled={isVolumeControlEnabled} />

			<VolumeControlToolbar value={searchInput} onChange={setSearchInput} />

			<TanStackTable<MetricreductionruletypesGettableReductionRuleDTO>
				columns={columns}
				data={rules}
				isLoading={isLoading}
				getRowKey={(rule): string => rule.metricName}
				orderBy={{ columnName: params.orderBy, order: params.order }}
				onSort={handleSort}
				disableVirtualScroll
			/>

			{!isLoading &&
				rules.length === 0 &&
				(isListError ? (
					<div className={styles.empty} data-testid="volume-control-tab-error">
						<Typography
							variant="paragraph"
							size="base"
							weight="regular"
							color="danger"
							as="span"
							textOverflow="wrap"
						>
							Failed to load volume control rules. Please try again.
						</Typography>
					</div>
				) : (
					<div className={styles.empty} data-testid="volume-control-tab-empty">
						<Typography
							variant="paragraph"
							size="base"
							weight="regular"
							color="secondary"
							as="span"
							textOverflow="wrap"
						>
							No volume control rules yet. Open a metric and set one up to start
							reducing its series volume.
						</Typography>
					</div>
				))}

			{total > 0 && (
				<Pagination
					current={Math.floor(params.offset / params.limit) + 1}
					pageSize={params.limit}
					total={total}
					onPageChange={handlePageChange}
				/>
			)}

			{canManageVolumeControl && selectedRule && (
				<VolumeControlConfigDrawer
					metricName={selectedRule.metricName}
					existingRule={selectedRule}
					open={!!selectedRule}
					onClose={(): void => setSelectedRule(null)}
				/>
			)}
		</div>
	);
}

export default VolumeControlTab;
