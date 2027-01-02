import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';
import dayjs from 'dayjs';

interface QuantityData {
	metric: string;
	quantity: ArrayLike<number | null>;
	cost: ArrayLike<number | null | undefined>;
}

interface DataPoint {
	date: string;
	metric: {
		total: number;
		cost: number;
	};
	trace: {
		total: number;
		cost: number;
	};
	log: {
		total: number;
		cost: number;
	};
}

interface CsvData {
	Date: string;
	'Metrics Vol (Mn samples)': number;
	'Metrics Cost ($)': number;
	'Traces Vol (GBs)': number;
	'Traces Cost ($)': number;
	'Logs Vol (GBs)': number;
	'Logs Cost ($)': number;
}

const formatDate = (timestamp: number): string =>
	dayjs.unix(timestamp).format(DATE_TIME_FORMATS.US_DATE);

const generateCsvData = (
	timestamps: number[],
	quantityData: QuantityData[],
): CsvData[] => {
	const metrics = quantityData.find((series) => series.metric === 'Metrics');
	const traces = quantityData.find((series) => series.metric === 'Traces');
	const logs = quantityData.find((series) => series.metric === 'Logs');

	const formattedData: DataPoint[] = timestamps.map((timestamp, index) => ({
		date: formatDate(timestamp),
		metric: {
			total: metrics?.quantity[index] ?? 0,
			cost: metrics?.cost[index] ?? 0,
		},
		trace: {
			total: traces?.quantity[index] ?? 0,
			cost: traces?.cost[index] ?? 0,
		},
		log: {
			total: logs?.quantity[index] ?? 0,
			cost: logs?.cost[index] ?? 0,
		},
	}));

	// Calculate totals
	const totals = formattedData.reduce(
		(acc, dataPoint) => {
			acc.metric.total += dataPoint.metric.total;
			acc.metric.cost += dataPoint.metric.cost;
			acc.trace.total += dataPoint.trace.total;
			acc.trace.cost += dataPoint.trace.cost;
			acc.log.total += dataPoint.log.total;
			acc.log.cost += dataPoint.log.cost;
			return acc;
		},
		{
			metric: { total: 0, cost: 0 },
			trace: { total: 0, cost: 0 },
			log: { total: 0, cost: 0 },
		},
	);

	const csvData: CsvData[] = formattedData.map((dataPoint) => ({
		Date: dataPoint.date,
		'Metrics Vol (Mn samples)': parseFloat(dataPoint.metric.total.toFixed(2)),
		'Metrics Cost ($)': parseFloat(dataPoint.metric.cost.toFixed(2)),
		'Traces Vol (GBs)': parseFloat(dataPoint.trace.total.toFixed(2)),
		'Traces Cost ($)': parseFloat(dataPoint.trace.cost.toFixed(2)),
		'Logs Vol (GBs)': parseFloat(dataPoint.log.total.toFixed(2)),
		'Logs Cost ($)': parseFloat(dataPoint.log.cost.toFixed(2)),
	}));

	// Add totals row
	csvData.push({
		Date: 'Total',
		'Metrics Vol (Mn samples)': parseFloat(totals.metric.total.toFixed(2)),
		'Metrics Cost ($)': parseFloat(totals.metric.cost.toFixed(2)),
		'Traces Vol (GBs)': parseFloat(totals.trace.total.toFixed(2)),
		'Traces Cost ($)': parseFloat(totals.trace.cost.toFixed(2)),
		'Logs Vol (GBs)': parseFloat(totals.log.total.toFixed(2)),
		'Logs Cost ($)': parseFloat(totals.log.cost.toFixed(2)),
	});

	return csvData;
};

export default generateCsvData;
