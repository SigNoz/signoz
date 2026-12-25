import type { SpaceCompactProps } from './types';
import { getSpaceCompactClassName, toChildArray } from './utils';

/** Lays children out without item wrappers. */
function SpaceCompact({
	direction,
	block,
	className,
	children,
	...rest
}: SpaceCompactProps): JSX.Element | null {
	const childNodes = toChildArray(children);
	if (childNodes.length === 0) {
		return null;
	}
	return (
		<div
			className={getSpaceCompactClassName({ className, direction, block })}
			{...rest}
		>
			{children}
		</div>
	);
}

export default SpaceCompact;
