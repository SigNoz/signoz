import { type CSSProperties, useCallback } from 'react';
import cx from 'classnames';

import Badge from './Badge';
import { DEFAULT_LINE_COLOR, MARCH_PX_PER_SECOND } from './constants';
import { blendColors, dashPattern, shapeFill } from './layout';
import type { DrawnGroup } from './types';

import Styles from './OverlayLayer.module.scss';

interface MarkStyle extends CSSProperties {
	'--line-color': string;
	'--glow-color': string;
	'--shape-fill': string;
	'--dash-image': string;
	'--dash-period': string;
	'--march-duration': string;
	'--badge-offset': string;
}

interface OverlayMarkProps<T> {
	group: DrawnGroup<T>;
	/** Badge text; without one the badge is a diamond. */
	text: string | undefined;
	/** From the plot's edge, for a badge stacked past the first row. */
	badgeOffsetPx: number;
	isHovered: boolean;
	/** Hands the layer the top badge to measure. */
	registerBadge: (key: string, element: HTMLSpanElement | null) => void;
}

/** One drawn group: a dashed line or a band, with a badge at each end. */
export default function OverlayMark<T>({
	group,
	text,
	badgeOffsetPx,
	isHovered,
	registerBadge,
}: OverlayMarkProps<T>): JSX.Element {
	const { key, members, span, px, isCluster } = group;
	const measure = useCallback(
		(element: HTMLSpanElement | null): void => registerBadge(key, element),
		[registerBadge, key],
	);

	const colors = members.map((item) => item.color ?? DEFAULT_LINE_COLOR);
	const dash = dashPattern(colors);
	const style: MarkStyle = {
		left: span ? span[0] : px,
		width: span ? span[1] - span[0] : undefined,
		'--line-color': colors[0],
		'--glow-color': blendColors(colors),
		'--shape-fill': shapeFill(colors, isCluster),
		'--dash-image': dash.image,
		'--dash-period': `${dash.period}px`,
		'--march-duration': `${dash.period / MARCH_PX_PER_SECOND}s`,
		'--badge-offset': `${badgeOffsetPx}px`,
	};
	const groupKind = members.length > 1 && (isCluster ? 'cluster' : 'stack');

	return (
		<div
			className={cx(Styles.item, { [Styles.range]: span })}
			style={style}
			data-testid={span ? 'overlay-range' : 'overlay-point'}
			data-key={key}
			data-hovered={isHovered}
			data-group={groupKind || undefined}
		>
			{span ? (
				<>
					<span className={cx(Styles.rule, Styles.ruleStart)} />
					<span className={cx(Styles.rule, Styles.ruleEnd)} />
				</>
			) : (
				<span className={Styles.rule} />
			)}
			<Badge
				className={Styles.badgeTop}
				text={text}
				count={members.length}
				measure={measure}
			/>
			<Badge className={Styles.badgeBottom} text={text} count={members.length} />
		</div>
	);
}
