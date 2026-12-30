import type { ReactNode } from 'react';
import { Typography } from '@signozhq/ui/typography';

/** A muted uppercase label, such as a section title. */
export default function Caption({
	children,
	testId,
}: {
	children: ReactNode;
	testId?: string;
}): JSX.Element {
	return (
		<Typography
			variant="uppercase"
			size="small"
			weight="regular"
			color="secondary"
			as="span"
			display="block"
			textOverflow="ellipsis"
			testId={testId}
		>
			{children}
		</Typography>
	);
}
