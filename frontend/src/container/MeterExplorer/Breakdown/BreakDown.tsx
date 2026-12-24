// eslint-disable-next-line no-restricted-imports
import { useSelector } from 'react-redux';
import { SolidAlertTriangle, SolidInfoCircle } from '@signozhq/icons';
import { Callout } from '@signozhq/ui/callout';
import { LOCALSTORAGE } from 'constants/localStorage';
import dayjs from 'dayjs';
import { useGetTenantLicense } from 'hooks/useGetTenantLicense';
import { identity, noop } from 'lodash-es';
import DashboardContainer from 'pages/DashboardPage/DashboardContainer';
import {
	CHARTS_ONLY,
	withControls,
} from 'pages/DashboardPage/DashboardContainer/controls/presets';
import type { DashboardQuerySource } from 'pages/DashboardPage/DashboardContainer/store/slices/editContextSlice';
import { useQuery } from 'react-query';
import { AppState } from 'store/reducers';
import { GlobalReducer } from 'types/reducer/globalTime';
import { getScopedKey } from 'utils/storage';

import { COST_METER_DASHBOARD, COST_METER_DASHBOARD_ID } from './dashboard';
import { COST_METER_DRILLDOWN_ACTIONS } from './drilldownActions';
import ShortRangeWarning from './ShortRangeWarning';

import styles from './BreakDown.module.scss';

const CONTROLS = withControls(CHARTS_ONLY, {
	toolbar: { autoRefresh: false },
	panelActions: { drilldown: true },
});

// Built in the frontend, never fetched: the container reads it back from this cache entry.
const QUERY_KEY = [COST_METER_DASHBOARD_ID];
const QUERY_SOURCE: DashboardQuerySource = {
	queryKey: QUERY_KEY,
	select: identity,
};

function BreakDown(): JSX.Element {
	const { isCloudUser } = useGetTenantLicense();
	const { maxTime, minTime } = useSelector<AppState, GlobalReducer>(
		(state) => state.globalTime,
	);

	const isDateBeforeAugust22nd2025 = (minTime: number): boolean => {
		const august22nd2025UTC = dayjs.utc('2025-08-22T00:00:00Z');
		return dayjs(minTime / 1e6).isBefore(august22nd2025UTC);
	};
	const showShortRangeWarning = (maxTime - minTime) / 1e6 < 61 * 60 * 1000;

	useQuery(QUERY_KEY, () => COST_METER_DASHBOARD, {
		initialData: COST_METER_DASHBOARD,
		staleTime: Infinity,
	});

	return (
		<div className={styles.breakdown}>
			<section className={styles.notices}>
				<Callout.CloseablePersisted
					testId="cost-meter-utc-notice"
					storageKey={getScopedKey(LOCALSTORAGE.DISSMISSED_COST_METER_INFO)}
					color="primary"
					size="sm"
					icon={<SolidInfoCircle />}
				>
					Billing is calculated in UTC. To match your meter data with billing, select
					full-day ranges in UTC time (00:00 – 23:59 UTC). For example, if you’re in
					PT, for the billing of Jan 1, select your time range as Dec 31, 4:00 PM –
					Jan 1, 3:59 PM PT.
				</Callout.CloseablePersisted>
				{isCloudUser && isDateBeforeAugust22nd2025(minTime) && (
					<Callout
						testId="cost-meter-beta-warning"
						color="warning"
						size="sm"
						icon={<SolidAlertTriangle />}
					>
						Meter module data is accurate only from 22nd August 2025, 00:00 UTC
						onwards. Data before this time was collected during the beta phase and may
						be inaccurate.
					</Callout>
				)}
				{showShortRangeWarning && <ShortRangeWarning />}
			</section>
			<DashboardContainer
				dashboard={COST_METER_DASHBOARD}
				refetch={noop}
				querySource={QUERY_SOURCE}
				readOnly
				controls={CONTROLS}
				drilldownActions={COST_METER_DRILLDOWN_ACTIONS}
			/>
		</div>
	);
}

export default BreakDown;
