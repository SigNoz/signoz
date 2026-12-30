/** `originalHash` is the fragment the URL had, without `#`. */
export function joinUrl(
	pathname: string,
	query: URLSearchParams,
	fragment: URLSearchParams,
	originalHash: string,
): string {
	const search = query.toString();
	// Unchanged: keep the original text, or `#section` would become `#section=`.
	const originalNormalised = new URLSearchParams(originalHash).toString();
	const isUntouched = fragment.toString() === originalNormalised;
	const hash = isUntouched ? originalHash : fragment.toString();

	let url = pathname;
	if (search) {
		url += `?${search}`;
	}
	if (hash) {
		url += `#${hash}`;
	}
	return url;
}
