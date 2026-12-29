import {
	DashboardtypesPanelPluginKindDTO,
	Querybuildertypesv5QueryEnvelopeBuilderAIDTOType,
	Querybuildertypesv5QueryEnvelopeBuilderDTOType,
	Querybuildertypesv5QueryEnvelopeFormulaDTOType,
	Querybuildertypesv5QueryEnvelopePromQLDTOType,
	Querybuildertypesv5QueryEnvelopeTraceOperatorDTOType,
	type Querybuildertypesv5QueryEnvelopeDTO,
	type Querybuildertypesv5QueryRangeRequestDTOVariables,
} from 'api/generated/services/sigNoz.schemas';
import { isPlainObject } from 'lodash-es';
import { z } from 'zod';

// Raw SQL is left out: a chart runs as soon as it renders, without asking.
const queryType = z.enum({
	...Querybuildertypesv5QueryEnvelopeBuilderDTOType,
	...Querybuildertypesv5QueryEnvelopeBuilderAIDTOType,
	...Querybuildertypesv5QueryEnvelopeFormulaDTOType,
	...Querybuildertypesv5QueryEnvelopeTraceOperatorDTOType,
	...Querybuildertypesv5QueryEnvelopePromQLDTOType,
});

const queryEnvelope = z.object({
	type: queryType,
	spec: z.looseObject({ name: z.string() }),
});

/** The payload of an `ai-chart` block: a v5 query Noz has already run, and how to draw it. */
export const chartBlockSchema = z.object({
	title: z.string(),
	kind: z.enum(DashboardtypesPanelPluginKindDTO),
	unit: z.string().nullish(),
	query: z.object({
		start: z.number(),
		end: z.number(),
		compositeQuery: z.object({
			queries: z
				.array(
					z.custom<Querybuildertypesv5QueryEnvelopeDTO>(
						(value) => queryEnvelope.safeParse(value).success,
					),
				)
				.min(1),
		}),
		variables: z
			.custom<Querybuildertypesv5QueryRangeRequestDTOVariables>(isPlainObject)
			.optional(),
	}),
});
