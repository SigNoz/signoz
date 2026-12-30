import { resolveTexts } from 'hooks/dashboard/useContextVariables';
import { buildContextLinkUrl } from 'utils/contextLinks/buildContextLinkUrl';
import { parseContextLinkUrl } from 'utils/contextLinks/parseContextLinkUrl';
import type { ContextLinkParam } from 'utils/contextLinks/types';

/**
 * Resolves `{{var}}` tokens in a context-link URL. V2-local rather than the shared V1
 * `processContextLinks`, which drops repeated params.
 */
export function resolveContextLinkUrl(
	url: string,
	processedVariables: Record<string, string>,
): string {
	const { baseUrl, params, fragmentParams } = parseContextLinkUrl(url);
	const resolve = (text: string): string =>
		resolveTexts({ texts: [text], processedVariables }).fullTexts[0];
	const resolveParams = (entries: ContextLinkParam[]): ContextLinkParam[] =>
		entries.map(([key, value]) => [key, resolve(value)]);

	return buildContextLinkUrl({
		baseUrl: resolve(baseUrl),
		params: resolveParams(params),
		fragmentParams: resolveParams(fragmentParams),
	});
}
