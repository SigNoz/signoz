import { resolveTexts } from 'hooks/dashboard/useContextVariables';
import { parseContextLinkUrl } from 'utils/contextLinks/parseContextLinkUrl';

/**
 * Resolves `{{var}}` tokens in a context-link URL. V2-local rather than the shared V1
 * `processContextLinks`, which drops repeated params.
 */
export function resolveContextLinkUrl(
	url: string,
	processedVariables: Record<string, string>,
): string {
	const { baseUrl, params } = parseContextLinkUrl(url);
	const resolvedBase = resolveTexts({ texts: [baseUrl], processedVariables })
		.fullTexts[0];

	if (params.length === 0) {
		return resolvedBase;
	}

	const resolvedQuery = params
		.map(([key, value]) => {
			const resolvedValue = resolveTexts({
				texts: [value],
				processedVariables,
			}).fullTexts[0];
			return `${encodeURIComponent(key)}=${encodeURIComponent(resolvedValue)}`;
		})
		.join('&');

	return `${resolvedBase}?${resolvedQuery}`;
}
