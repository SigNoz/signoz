import { DashboardtypesQueryPluginVariantGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5CompositeQueryDTOKind as CompositeQueryKind } from 'api/generated/services/sigNoz.schemas';
import { getPanelDefinition } from 'pages/DashboardPage/DashboardContainer/Panels/registry';
import { buildPluginSpec } from 'pages/DashboardPage/DashboardContainer/Panels/utils/buildPluginSpec';
import { createDefaultPanel } from 'pages/DashboardPage/DashboardContainer/patchOps';

import type { NozChartSpec } from '../../NozChart/types';

import { chartBlockSchema } from './schemas';

/** The chart an `ai-chart` payload asks for, or null when it can't be drawn. */
export function toChartSpec(id: string, payload: unknown): NozChartSpec | null {
	const parsed = chartBlockSchema.safeParse(payload);
	if (!parsed.success) {
		return null;
	}

	const { title, kind, unit, query } = parsed.data;
	const definition = getPanelDefinition(kind);
	if (definition.mode === 'static') {
		return null;
	}

	const pluginSpec = buildPluginSpec(definition.sections);
	const { kind: panelKind, spec } = createDefaultPanel(
		kind,
		unit
			? { ...pluginSpec, formatting: { ...pluginSpec.formatting, unit } }
			: pluginSpec,
		[
			{
				kind: definition.queryCapabilities.requestType,
				spec: {
					plugin: {
						kind: CompositeQueryKind['signoz/CompositeQuery'],
						spec: { queries: query.compositeQuery.queries },
					},
				},
			},
		],
	);

	return {
		id,
		panel: { kind: panelKind, spec: { ...spec, display: { name: title } } },
		window: { startMs: query.start, endMs: query.end },
		variables: query.variables,
	};
}
