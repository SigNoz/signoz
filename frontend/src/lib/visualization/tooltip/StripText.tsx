import type { ReactNode } from 'react';
import { Typography } from '@signozhq/ui/typography';

/** The mono, muted text of the strip on top. */
export default function StripText({
	children,
	testId,
}: {
	children: ReactNode;
	testId?: string;
}): JSX.Element {
	return (
		<Typography
			variant="code"
			size="small"
			weight="medium"
			color="secondary"
			as="span"
			display="block"
			textOverflow="ellipsis"
			tabularNumbers
			testId={testId}
		>
			{children}
		</Typography>
	);
}
