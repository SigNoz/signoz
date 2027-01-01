import type { DashboardtypesPanelSpecDTO } from 'api/generated/services/sigNoz.schemas';

// The plugin spec is a discriminated union over panel kinds; reading/writing a shared
// slice (formatting, axes, …) by key is the one place the union must be narrowed. These
// helpers concentrate that cast so their callers stay declarative.
type PluginSpecSlice = Partial<Record<string, unknown>>;

export function getPluginSlice<T>(
	spec: DashboardtypesPanelSpecDTO,
	key: string,
): T | undefined {
	return (spec.plugin.spec as PluginSpecSlice)[key] as T | undefined;
}

export function updatePluginSlice(
	spec: DashboardtypesPanelSpecDTO,
	key: string,
	value: unknown,
): DashboardtypesPanelSpecDTO {
	return {
		...spec,
		plugin: {
			...spec.plugin,
			spec: { ...(spec.plugin.spec as PluginSpecSlice), [key]: value },
		},
	} as DashboardtypesPanelSpecDTO;
}
