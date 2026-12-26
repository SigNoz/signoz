/** Gap between the pointer and the tooltip. */
const OFFSET = 10;

interface Size {
	width: number;
	height: number;
}

function shouldFlip(position: number, size: number, limit: number): boolean {
	const clippedAfter = position + OFFSET + size - limit;
	return clippedAfter > 0 && clippedAfter > size - position - OFFSET;
}

export function getTooltipTransform(
	left: number,
	top: number,
	tooltip: Size,
	parent: Size,
): string {
	const flipLeft = shouldFlip(
		left,
		tooltip.width,
		parent.width || window.innerWidth,
	);
	// The portal node has no height of its own, so the window bounds it.
	const flipUp = parent.height
		? shouldFlip(top, tooltip.height, parent.height)
		: top + OFFSET + tooltip.height > window.innerHeight;

	const x = flipLeft ? left - tooltip.width - OFFSET : left + OFFSET;
	const y = flipUp ? top - tooltip.height - OFFSET : top + OFFSET;

	return `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
}
