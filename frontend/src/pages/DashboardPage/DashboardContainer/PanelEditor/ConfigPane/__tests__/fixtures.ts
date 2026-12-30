import {
	type DashboardtypesQueryDTO,
	DashboardtypesQueryPluginVariantGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5CompositeQueryDTOKind as CompositeQueryKind,
	Querybuildertypesv5QueryBuilderQueryGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5MetricAggregationDTOSignal as MetricSignal,
	Querybuildertypesv5QueryEnvelopeBuilderDTOType as BuilderQueryType,
	Querybuildertypesv5RequestTypeDTO,
} from 'api/generated/services/sigNoz.schemas';

/** One builder query per name, its legend `Legend <name>`. */
export const queriesNamed = (...names: string[]): DashboardtypesQueryDTO[] => [
	{
		kind: Querybuildertypesv5RequestTypeDTO.time_series,
		spec: {
			plugin: {
				kind: CompositeQueryKind['signoz/CompositeQuery'],
				spec: {
					queries: names.map((name) => ({
						type: BuilderQueryType.builder_query,
						spec: { name, signal: MetricSignal.metrics, legend: `Legend ${name}` },
					})),
				},
			},
		},
	},
];
