import type { Querybuildertypesv5OrderDirectionDTO } from 'api/generated/services/sigNoz.schemas';

export enum KafkaSpanKind {
	Producer = 'Producer',
	Consumer = 'Consumer',
}

/** Row keys the tables render and their row clicks write to the URL. */
export type KafkaGroupColumn =
	| 'topic'
	| 'partition'
	| 'consumer_group'
	| 'service_name'
	| 'client_id'
	| 'service_instance_id';

export type KafkaValueColumn =
	| 'p99'
	| 'error_rate'
	| 'error_percentage'
	| 'throughput'
	| 'ingestion_rate'
	| 'avg_msg_size'
	| 'byte_rate';

export interface KafkaMetricJoin {
	metricName: string;
	column: 'byte_rate' | 'latency';
	/** The metric label each group column joins on. */
	labels: Partial<Record<KafkaGroupColumn, string>>;
	/** Shown when no metric series matches the row. */
	missingValue: number | string;
	/** Puts the joined column ahead of the span values instead of after them. */
	beforeValues?: boolean;
}

export interface KafkaTableSpec {
	kind: KafkaSpanKind;
	filters: Partial<Record<KafkaGroupColumn, string>>;
	groupBy: KafkaGroupColumn[];
	values: KafkaValueColumn[];
	order?: {
		by: KafkaGroupColumn | 'throughput';
		direction: Querybuildertypesv5OrderDirectionDTO;
	};
	metricJoin?: KafkaMetricJoin;
}

export type SpanAggregation =
	| 'p99'
	| 'count'
	| 'errors'
	| 'rate'
	| 'avgBodySize'
	| 'bodySizeRate';

export type ReadAggregation = (aggregation: SpanAggregation) => number;
