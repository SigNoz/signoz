import { ReactNode } from 'react';
import { Badge } from '@signozhq/ui/badge';
import styled from 'styled-components';

export function PipelineIndexIcon({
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

export const ProcessorTypeWrapper = styled.div`
	display: flex;
	gap: 1rem;
	align-items: flex-start;
`;

export const FormWrapper = styled.div`
	width: 100%;
`;
