import cx from 'classnames';
import { Typography } from '@signozhq/ui/typography';

import Styles from './OverlayLayer.module.scss';

/** A mark's label at one end of its line: a pill with text, or a diamond with a count. */
export default function Badge({
	className,
	text,
	count,
	measure,
}: {
	className: string;
	text: string | undefined;
	count: number;
	measure?: (element: HTMLSpanElement | null) => void;
}): JSX.Element {
	return (
		<span
			ref={measure}
			className={cx(Styles.badge, text ? Styles.pill : Styles.diamond, className)}
			data-testid="overlay-badge"
		>
			{text ? (
				<Typography
					variant="code"
					size="small"
					weight="medium"
					color="inherit"
					as="span"
					textOverflow="visible"
				>
					{text}
				</Typography>
			) : (
				<>
					<span className={Styles.shape} />
					{count > 1 && <span className={Styles.count}>{count}</span>}
				</>
			)}
		</span>
	);
}
