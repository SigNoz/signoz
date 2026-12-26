export interface AddedTags {
	tags: string[];
	/** Message of the first rejected tag, `''` when none was. */
	error: string;
}

/** Splits only `texts`: `selected` values are kept as they are. */
export function addTags(
	selected: string[],
	texts: string[],
	separators: RegExp,
	validate?: (tag: string) => string | undefined,
): AddedTags {
	const tags = new Set(selected);
	let error = '';

	texts
		.flatMap((text) => text.split(separators))
		.map((part) => part.trim())
		.filter(Boolean)
		.forEach((tag) => {
			const rejection = validate?.(tag);
			if (rejection) {
				error = error || rejection;
				return;
			}
			tags.add(tag);
		});

	return { tags: [...tags], error };
}
