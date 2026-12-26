import { z } from 'zod';

const variableValue = z.union([z.string(), z.number(), z.boolean()]);

/** The arguments of `signoz_query_dashboard_panel` a chart needs. */
export const savedPanelInputSchema = z.object({
	dashboardId: z.string().nullish(),
	systemName: z.string().nullish(),
	panel: z.string(),
	variables: z
		.record(z.string(), z.union([variableValue, z.array(variableValue)]))
		.nullish(),
});

export type SavedPanelInput = z.infer<typeof savedPanelInputSchema>;
