import { ReactNode } from 'react';
import { Badge } from '@signozhq/ui/badge';
import { themeColors } from 'constants/theme';
import styled from 'styled-components';

export const FooterButtonWrapper = styled.div`
	margin-left: 6.2rem;
`;

export const IconListStyle = styled.div`
	display: flex;
	gap: 1rem;
	justify-content: flex-end;
`;

export const ColumnDataStyle = styled.span`
	font-size: 0.75rem;
`;

export const ListDataStyle = styled.div`
	margin: 0.125rem;
	padding: 0.313rem;
	border: none;
	font-style: normal;
	font-weight: 400;
	font-size: 0.75rem;
	line-height: 1.25rem;
`;

export function ProcessorIndexIcon({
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

export const Container = styled.div`
	margin-top: 3rem;
`;

export const LastActionColumn = styled.div`
	display: flex;
	justify-content: center;
	gap: 1.25rem;
	align-items: center;
`;

export const ModeAndConfigWrapper = styled.div`
	display: flex;
	gap: 0.5rem;
	justify-content: flex-end;
	color: ${themeColors.gamboge};
	margin: 0.125rem;
	padding: 0.313rem;
`;

export const SaveConfigWrapper = styled.div`
	display: flex;
	justify-content: flex-end;
	gap: 0.938rem;
	margin-top: 1.25rem;
`;
