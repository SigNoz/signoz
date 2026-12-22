import { useState } from 'react';
import { SolidAlertTriangle } from '@signozhq/icons';
import { Callout } from '@signozhq/ui/callout';

function ShortRangeWarning(): JSX.Element {
	const [isClosed, setIsClosed] = useState(false);

	return (
		<Callout.Closeable
			testId="cost-meter-short-range-warning"
			color="warning"
			size="sm"
			icon={<SolidAlertTriangle />}
			closed={isClosed}
			onClose={(): void => setIsClosed(true)}
		>
			Meter metrics data is aggregated over 1 hour period. Please select time range
			accordingly.{' '}
			<Callout.Link
				href="https://signoz.io/docs/cost-meter/overview/#get-started"
				target="_blank"
			>
				Learn more
			</Callout.Link>
			.
		</Callout.Closeable>
	);
}

export default ShortRangeWarning;
