import type { ComponentProps, ReactNode } from 'react';
import { Badge } from '@signozhq/ui/badge';
import { Tooltip } from '@signozhq/ui/tooltip';

import { IN_USE_BADGE_TOOLTIP } from '../../table.constants';

interface TemplateBadgeProps {
	color: ComponentProps<typeof Badge>['color'];
	tooltip: string;
	testId: string;
	children: ReactNode;
}

export function TemplateBadge({
	color,
	tooltip,
	testId,
	children,
}: TemplateBadgeProps): JSX.Element {
	return (
		<Tooltip title={tooltip}>
			<span>
				<Badge
					textTransform="none"
					variant="outlined"
					color={color}
					testId={testId}
				>
					{children}
				</Badge>
			</span>
		</Tooltip>
	);
}

/** Marks the template whose body the rule being edited has. */
export function InUseBadge({ testId }: { testId: string }): JSX.Element {
	return (
		<TemplateBadge color="success" tooltip={IN_USE_BADGE_TOOLTIP} testId={testId}>
			In use
		</TemplateBadge>
	);
}
