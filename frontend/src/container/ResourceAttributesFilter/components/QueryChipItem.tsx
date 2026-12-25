import { ComponentProps } from 'react';
import { Badge } from '@signozhq/ui/badge';

function QueryChipItem(
	props: Omit<
		ComponentProps<typeof Badge>,
		'color' | 'variant' | 'textTransform'
	>,
): JSX.Element {
	return (
		<Badge {...props} color="secondary" variant="solid" textTransform="none" />
	);
}

export default QueryChipItem;
