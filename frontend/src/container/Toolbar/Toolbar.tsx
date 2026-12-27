import { useMemo } from 'react';
import { useAppLocation } from 'lib/router/useAppLocation';
import ROUTES from 'constants/routes';
import LiveLogsPauseResume from 'container/LiveLogs/LiveLogsPauseResume/LiveLogsPauseResume';
import DateTimeSelectionV2 from 'container/TopNav/DateTimeSelectionV2';
import { noop } from 'lodash-es';

import './Toolbar.styles.scss';

interface ToolbarProps {
	showAutoRefresh: boolean;
	leftActions?: JSX.Element;
	rightActions?: JSX.Element;
	warningElement?: JSX.Element;
	onGoLive?: () => void;
	onExitLiveLogs?: () => void;
	showLiveLogs?: boolean;
}

const DEFAULT_ON_EXIT_LIVE_LOGS = (): void => {};

const DEFAULT_ON_GO_LIVE = (): void => noop();

const DEFAULT_WARNING_ELEMENT = <div />;

const DEFAULT_RIGHT_ACTIONS = <div />;

const DEFAULT_LEFT_ACTIONS = <div />;

export default function Toolbar({
	showAutoRefresh,
	leftActions = DEFAULT_LEFT_ACTIONS,
	rightActions = DEFAULT_RIGHT_ACTIONS,
	warningElement = DEFAULT_WARNING_ELEMENT,
	showLiveLogs = false,
	onGoLive = DEFAULT_ON_GO_LIVE,
	onExitLiveLogs = DEFAULT_ON_EXIT_LIVE_LOGS,
}: ToolbarProps): JSX.Element {
	const { pathname } = useAppLocation();

	const isLogsExplorerPage = useMemo(
		() => pathname === ROUTES.LOGS_EXPLORER,
		[pathname],
	);

	const isApiMonitoringPage = useMemo(
		() => pathname === ROUTES.API_MONITORING,
		[pathname],
	);

	return (
		<div className="toolbar">
			<div className="leftActions">{leftActions}</div>

			<div className="rightActions">
				<div className="timeRange">
					{warningElement}
					{showLiveLogs && <LiveLogsPauseResume />}
					<DateTimeSelectionV2
						showLiveLogs={showLiveLogs}
						onExitLiveLogs={onExitLiveLogs}
						onGoLive={onGoLive}
						showAutoRefresh={showAutoRefresh}
						showRefreshText={!isLogsExplorerPage && !isApiMonitoringPage}
						hideShareModal
					/>
				</div>

				{rightActions}
			</div>
		</div>
	);
}
