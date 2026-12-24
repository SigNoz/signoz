import { ReactNode } from 'react';
import { Badge } from '@signozhq/ui/badge';

function ProcessorIndexIcon({
	children,
}: {
	children: ReactNode;
}): JSX.Element {
	return (
		<Badge variant="solid" color="primary">
			{children}
		</Badge>
	);
}

export default ProcessorIndexIcon;
