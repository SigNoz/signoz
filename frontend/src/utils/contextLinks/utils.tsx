import { resolveTexts } from 'hooks/dashboard/useContextVariables';
import { ContextLinkProps } from 'types/api/widgets/widget';
import { buildContextLinkUrl } from 'utils/contextLinks/buildContextLinkUrl';
import { parseContextLinkUrl } from 'utils/contextLinks/parseContextLinkUrl';
import type { ContextLinkParam } from 'utils/contextLinks/types';

interface ProcessedContextLink {
	id: string;
	label: string;
	url: string;
}

// Utility function to process context links with variable resolution and URL encoding
const processContextLinks = (
	contextLinks: ContextLinkProps[],
	processedVariables: Record<string, string>,
	maxLength?: number,
): ProcessedContextLink[] => {
	// Extract all labels and URLs for batch processing
	const labels = contextLinks.map(({ label }) => label);
	const urls = contextLinks.map(({ url }) => url);

	// Resolve variables in labels
	const resolvedLabels = resolveTexts({
		texts: labels,
		processedVariables,
		maxLength,
	});

	// Process URLs with proper encoding/decoding
	const finalUrls = urls.map((url) => {
		if (typeof url !== 'string') {
			return url;
		}

		try {
			const { baseUrl, params, fragmentParams } = parseContextLinkUrl(url);
			const resolve = (text: string): string =>
				resolveTexts({ texts: [text], processedVariables }).fullTexts[0];
			// A repeated param keeps its last value.
			const resolveParams = (entries: ContextLinkParam[]): ContextLinkParam[] =>
				[...new Map(entries)].map(([key, value]) => [key, resolve(value)]);

			return buildContextLinkUrl({
				baseUrl: resolve(baseUrl),
				params: resolveParams(params),
				fragmentParams: resolveParams(fragmentParams),
			});
		} catch (error) {
			console.warn('Failed to process URL, using original URL:', error);
			return url;
		}
	});

	// Return processed context links
	return contextLinks.map((link, index) => ({
		id: link.id,
		label: resolvedLabels.fullTexts[index],
		url: finalUrls[index],
	}));
};

export { processContextLinks };
