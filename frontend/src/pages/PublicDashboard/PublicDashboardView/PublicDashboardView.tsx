import type {
	DashboardtypesGettableDashboardV2DTO,
	DashboardtypesGettablePublicDashboardDataV2DTO,
} from 'api/generated/services/sigNoz.schemas';
import { Typography } from '@signozhq/ui/typography';
import { DEFAULT_TIME_RANGE } from 'container/TopNav/DateTimeSelectionV2/constants';
import type { Time } from 'container/TopNav/DateTimeSelectionV2/types';
import {
	getPublicDashboardQueryKey,
	PublicDashboardSchema,
	type ResolvedPublicDashboard,
} from 'hooks/dashboard/useGetResolvedPublicDashboard';
import { isValidShortHandDateTimeFormat } from 'lib/getMinMax';
import { noop } from 'lodash-es';
import DashboardContainer from 'pages/DashboardPage/DashboardContainer';
import {
	CHARTS_ONLY,
	withControls,
} from 'pages/DashboardPage/DashboardContainer/controls/presets';
import type { DashboardQuerySource } from 'pages/DashboardPage/DashboardContainer/store/slices/editContextSlice';
import { useMemo } from 'react';
import { GlobalTimeProvider } from 'store/globalTime';

import signozBrandLogoUrl from '@/assets/Logos/signoz-brand-logo.svg';

import { getPublicQueryRunner, toContainerDashboard } from './publicDashboard';
import PublicTimeControls from './PublicTimeControls/PublicTimeControls';
import styles from './PublicDashboardView.module.scss';

interface PublicDashboardViewProps {
	publicDashboardId: string;
	data: DashboardtypesGettablePublicDashboardDataV2DTO;
}

/** A published dashboard: the shared one, read-only, on its own time and the public endpoints. */
function PublicDashboardView({
	publicDashboardId,
	data,
}: PublicDashboardViewProps): JSX.Element {
	const { timeRangeEnabled = false, defaultTimeRange = '' } =
		data.publicDashboard ?? {};
	const initialTime = isValidShortHandDateTimeFormat(defaultTimeRange)
		? (defaultTimeRange as Time)
		: DEFAULT_TIME_RANGE;

	const dashboard = useMemo(
		() => toContainerDashboard(publicDashboardId, data),
		[publicDashboardId, data],
	);
	const querySource = useMemo<DashboardQuerySource>(
		() => ({
			queryKey: getPublicDashboardQueryKey(publicDashboardId),
			select: (
				resolved: ResolvedPublicDashboard,
			): DashboardtypesGettableDashboardV2DTO | undefined =>
				resolved.schema === PublicDashboardSchema.V2
					? toContainerDashboard(publicDashboardId, resolved.data)
					: undefined,
		}),
		[publicDashboardId],
	);
	const queryRunner = useMemo(
		() => getPublicQueryRunner(publicDashboardId),
		[publicDashboardId],
	);
	const controls = useMemo(
		() =>
			withControls(CHARTS_ONLY, {
				toolbar: false,
				panelActions: { zoom: timeRangeEnabled },
			}),
		[timeRangeEnabled],
	);

	return (
		<GlobalTimeProvider
			key={publicDashboardId}
			name={`public-${publicDashboardId}`}
			initialTime={initialTime}
		>
			<div className={styles.container}>
				<div className={styles.header}>
					<div className={styles.headerLeft}>
						<div className={styles.brand}>
							<img
								src={signozBrandLogoUrl}
								alt="SigNoz"
								className={styles.brandLogo}
							/>
							<Typography
								variant="paragraph"
								size="base"
								weight="bold"
								color="inherit"
								as="span"
								textOverflow="wrap"
							>
								SigNoz
							</Typography>
						</div>
						<Typography
							variant="paragraph"
							size="base"
							weight="regular"
							color="secondary"
							as="span"
							display="inline-block"
							textOverflow="ellipsis"
						>
							{dashboard?.spec.display.name}
						</Typography>
					</div>

					{timeRangeEnabled && <PublicTimeControls defaultTime={initialTime} />}
				</div>

				<div className={styles.content}>
					{dashboard && (
						<DashboardContainer
							dashboard={dashboard}
							refetch={noop}
							querySource={querySource}
							readOnly
							controls={controls}
							queryRunner={queryRunner}
						/>
					)}
				</div>
			</div>
		</GlobalTimeProvider>
	);
}

export default PublicDashboardView;
