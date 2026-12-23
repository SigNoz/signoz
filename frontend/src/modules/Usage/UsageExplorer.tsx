//@ts-nocheck

import { useEffect, useState } from 'react';
// eslint-disable-next-line no-restricted-imports
import { connect, useSelector } from 'react-redux';
import { Select, SelectItemKind } from '@signozhq/ui/select';
import Space from 'periscope/components/Space/Space';
import { Typography } from '@signozhq/ui/typography';
import Graph from 'components/Graph';
import { GetService, getUsageData, UsageDataItem } from 'store/actions';
import { AppState } from 'store/reducers';
import { GlobalTime } from 'types/actions/globalTime';
import { GlobalReducer } from 'types/reducer/globalTime';
import MetricReducer from 'types/reducer/metrics';
import { isOnboardingSkipped } from 'utils/app';

import styles from './UsageExplorer.module.scss';

interface UsageExplorerProps {
	usageData: UsageDataItem[];
	getUsageData: (
		minTime: number,
		maxTime: number,
		selectedInterval: number,
		selectedService: string,
	) => void;
	getServicesList: ({
		selectedTimeInterval,
	}: {
		selectedTimeInterval: GlobalReducer['selectedTime'];
	}) => void;
	globalTime: GlobalTime;
	totalCount: number;
}
const timeDaysOptions = [
	{ value: 30, label: 'Last 30 Days' },
	{ value: 7, label: 'Last week' },
	{ value: 1, label: 'Last day' },
];

const interval = [
	{
		value: 604800,
		chartDivideMultiplier: 1,
		label: 'Weekly',
		applicableOn: [timeDaysOptions[0]],
	},
	{
		value: 86400,
		chartDivideMultiplier: 30,
		label: 'Daily',
		applicableOn: [timeDaysOptions[0], timeDaysOptions[1]],
	},
	{
		value: 3600,
		chartDivideMultiplier: 10,
		label: 'Hours',
		applicableOn: [timeDaysOptions[2], timeDaysOptions[1]],
	},
];

function _UsageExplorer(props: UsageExplorerProps): JSX.Element {
	const [selectedTime, setSelectedTime] = useState(timeDaysOptions[1]);
	const [selectedInterval, setSelectedInterval] = useState(interval[2]);
	const [selectedService, setSelectedService] = useState<string>('');
	const { selectedTime: globalSelectedTime } = useSelector<
		AppState,
		GlobalReducer
	>((state) => state.globalTime);
	const { getServicesList, getUsageData, globalTime, totalCount, usageData } =
		props;
	const { services } = useSelector<AppState, MetricReducer>(
		(state) => state.metrics,
	);

	useEffect(() => {
		if (selectedTime && selectedInterval) {
			const maxTime = new Date().getTime() * 1000000;
			const minTime = maxTime - selectedTime.value * 24 * 3600000 * 1000000;

			getUsageData(minTime, maxTime, selectedInterval.value, selectedService);
		}
	}, [selectedTime, selectedInterval, selectedService, getUsageData]);

	useEffect(() => {
		getServicesList({
			selectedTimeInterval: globalSelectedTime,
		});
	}, [globalTime, getServicesList, globalSelectedTime]);

	const data = {
		labels: usageData.map((s) => new Date(s.timestamp / 1000000)),
		datasets: [
			{
				label: 'Span Count',
				data: usageData.map((s) => s.count),
				backgroundColor: 'rgba(255, 99, 132, 0.2)',
				borderColor: 'rgba(255, 99, 132, 1)',
				borderWidth: 2,
			},
		],
	};

	return (
		<>
			<Space style={{ marginTop: 40, marginLeft: 20 }}>
				<Select
					testId="usage-time-range"
					value={String(selectedTime.value)}
					items={timeDaysOptions.map(({ value, label }) => ({
						type: SelectItemKind.Item,
						value: String(value),
						label,
					}))}
					placeholder="Time range"
					onChange={(value): void => {
						const next = timeDaysOptions.find((item) => String(item.value) === value);
						if (next) {
							setSelectedTime(next);
						}
					}}
				/>
				<Select
					testId="usage-interval"
					value={String(selectedInterval.value)}
					items={interval
						.filter((interval) => interval.applicableOn.includes(selectedTime))
						.map((item) => ({
							type: SelectItemKind.Item,
							value: String(item.value),
							label: item.label,
						}))}
					placeholder="Interval"
					displayValue={(): string => selectedInterval.label}
					onChange={(value): void => {
						const next = interval.find((item) => String(item.value) === value);
						if (next) {
							setSelectedInterval(next);
						}
					}}
				/>
				<Select
					testId="usage-service"
					value={selectedService || 'all'}
					items={[
						{ type: SelectItemKind.Item, value: 'all', label: 'All Services' },
						...(services ?? []).map((service) => ({
							type: SelectItemKind.Item,
							value: service.serviceName,
							label: service.serviceName,
						})),
					]}
					placeholder="Service"
					onChange={(value): void => {
						setSelectedService(value === 'all' ? '' : String(value));
					}}
				/>

				{isOnboardingSkipped() && totalCount === 0 ? (
					<Space
						style={{
							width: '100%',
							margin: '40px 0',
							marginLeft: 20,
							justifyContent: 'center',
						}}
					>
						<Typography
							variant="paragraph"
							size="base"
							weight="regular"
							color="inherit"
							as="span"
							textOverflow="wrap"
						>
							No spans found. Please add instrumentation (follow this
							<a
								href="https://signoz.io/docs/instrumentation/overview"
								target="_blank"
								style={{ marginLeft: 3 }}
								rel="noreferrer"
							>
								guide
							</a>
							)
						</Typography>
					</Space>
				) : (
					<Space style={{ display: 'block', marginLeft: 20, width: 200 }}>
						<Typography
							variant="paragraph"
							size="base"
							weight="regular"
							color="inherit"
							as="span"
							textOverflow="wrap"
						>{`Total count is ${totalCount}`}</Typography>
					</Space>
				)}
			</Space>

			<div className={styles.graphCard}>
				<Graph name="usage" data={data} type="bar" />
			</div>
		</>
	);
}

const mapStateToProps = (
	state: AppState,
): {
	totalCount: number;
	globalTime: GlobalTime;
	usageData: UsageDataItem[];
} => {
	let totalCount = 0;
	for (const item of state.usageDate) {
		totalCount += item.count;
	}
	return {
		totalCount,
		usageData: state.usageDate,
		globalTime: state.globalTime,
	};
};

export const UsageExplorer = connect(mapStateToProps, {
	getUsageData,
	getServicesList: GetService,
})(_UsageExplorer);
