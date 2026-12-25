import { useCallback, useMemo, useState } from 'react';
import { Spinner as OverlaySpinner } from '@signozhq/ui/spinner';
import Empty from 'periscope/components/Empty/Empty';
import cx from 'classnames';
import Spinner from 'components/Spinner';
import { HoveredBar } from 'hooks/TracesFunnels/funnelGraph/types';
import useFunnelGraph from 'hooks/TracesFunnels/useFunnelGraph';
import { useFunnelStepsGraphData } from 'hooks/TracesFunnels/useFunnels';
import { useFunnelContext } from 'pages/TracesFunnels/FunnelContext';

import FunnelGraphChart from './FunnelGraphChart';

import './FunnelGraph.styles.scss';

function FunnelGraph(): JSX.Element {
	const { funnelId, startTime, endTime, steps } = useFunnelContext();

	const payload = {
		start_time: startTime,
		end_time: endTime,
		steps,
	};

	const {
		data: stepsData,
		isLoading,
		isFetching,
		isError,
	} = useFunnelStepsGraphData(funnelId, payload);

	const data = useMemo(
		() => stepsData?.payload?.data?.[0]?.data,
		[stepsData?.payload?.data],
	);

	const [hoveredBar, setHoveredBar] = useState<HoveredBar | null>(null);

	const {
		successSteps,
		errorSteps,
		totalSteps,
		config,
		chartData,
		plotRef,
		renderLegendItem,
	} = useFunnelGraph({
		data,
		hoveredBar,
	});

	const handleLegendHover = useCallback(
		(index: number, type: HoveredBar['type']) => {
			const hover = { index, type };
			setHoveredBar(hover);
		},
		[setHoveredBar],
	);

	const handleLegendLeave = useCallback(() => {
		setHoveredBar(null);
	}, [setHoveredBar]);

	if (isLoading) {
		return (
			<div className="funnel-graph">
				<Spinner size="default" />
			</div>
		);
	}

	if (!data) {
		return (
			<div className="funnel-graph">
				<Empty description="No data" />
			</div>
		);
	}

	if (isError) {
		return (
			<div className="funnel-graph">
				<Empty description="Error fetching data. If the problem persists, please contact support." />
			</div>
		);
	}

	return (
		<div className="funnel-graph__loading" aria-busy={isFetching}>
			{isFetching && (
				<div className="funnel-graph__spinner">
					<OverlaySpinner />
				</div>
			)}
			<div className={cx('funnel-graph', `funnel-graph--${totalSteps}-columns`)}>
				<FunnelGraphChart config={config} data={chartData} plotRef={plotRef} />
				<div className="funnel-graph__legends">
					{Array.from({ length: totalSteps }, (_, index) => {
						const prevTotalSpans =
							index > 0
								? successSteps[index - 1] + errorSteps[index - 1]
								: successSteps[0] + errorSteps[0];
						return renderLegendItem(
							index + 1,
							successSteps[index],
							errorSteps[index],
							prevTotalSpans,
							{
								onTotalHover: () => handleLegendHover(index, 'total'),
								onErrorHover: () => handleLegendHover(index, 'error'),
								onLegendLeave: handleLegendLeave,
							},
						);
					})}
				</div>
			</div>
		</div>
	);
}

export default FunnelGraph;
