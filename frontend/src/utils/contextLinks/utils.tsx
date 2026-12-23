import { resolveTexts } from 'hooks/dashboard/useContextVariables';
import { ContextLinkProps } from 'types/api/widgets/widget';
import { parseContextLinkUrl } from 'utils/contextLinks/parseContextLinkUrl';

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
			// 1. Get the URL and extract base URL and decoded query params
			const { baseUrl, params } = parseContextLinkUrl(url);
			// Resolve variables in base URL.
			const resolvedBaseUrlResult = resolveTexts({
				texts: [baseUrl],
				processedVariables,
			});
			const resolvedBaseUrl = resolvedBaseUrlResult.fullTexts[0];

			if (params.length === 0) {
				return resolvedBaseUrl;
			}

			const processedParams: Record<string, string> = {};

			// 2. Process each parameter
			params.forEach(([key, value]) => {
				// 3. Pass through resolve text for variable resolution
				const resolvedTextsResult = resolveTexts({
					texts: [value],
					processedVariables,
				});
				const resolvedValue = resolvedTextsResult.fullTexts[0];

				// 4. Encode the resolved value
				processedParams[key] = encodeURIComponent(resolvedValue);
			});

			// 5. Create new URL with processed parameters
			const newQueryString = Object.entries(processedParams)
				.map(([key, value]) => `${encodeURIComponent(key)}=${value}`)
				.join('&');

			return `${resolvedBaseUrl}?${newQueryString}`;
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
