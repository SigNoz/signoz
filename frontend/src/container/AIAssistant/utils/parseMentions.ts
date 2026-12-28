import type { ManualReferenceDTO } from '@signozhq/noz-client';

function toMention(reference: unknown): ManualReferenceDTO | undefined {
	if (
		!reference ||
		typeof reference !== 'object' ||
		!('kind' in reference) ||
		!('resourceId' in reference)
	) {
		return undefined;
	}
	const { kind, resourceId } = reference;
	if (
		(kind !== 'dashboard' && kind !== 'alert' && kind !== 'service') ||
		typeof resourceId !== 'string' ||
		!resourceId
	) {
		return undefined;
	}
	const name = 'resourceName' in reference ? reference.resourceName : undefined;
	return {
		kind,
		resourceId,
		...(typeof name === 'string' && name.trim() && { resourceName: name }),
	};
}

// Saved reply blocks have no typed schema. Keep the same checks for live receipts.
export function parseMentions(
	mentions: unknown,
): ManualReferenceDTO[] | undefined {
	if (!Array.isArray(mentions)) {
		return undefined;
	}
	const parsed = mentions.map(toMention).filter((item) => item !== undefined);
	return parsed.length ? parsed : undefined;
}
