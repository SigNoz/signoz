import styled from 'styled-components';

export const ErrorTextContainer = styled.div`
	&&& {
		margin-top: 2rem;
		margin-bottom: 2rem;
		display: flex;
		align-items: center;
		gap: 1rem;

		> article {
			margin-right: 1rem;
		}
	}
`;

export const ErrorText = styled.p`
	margin: 0;
	font-size: 14px;
	line-height: 1.5;
	font-weight: 400;
	color: var(--warning-background);
	font-style: italic;
`;

export const ActionItemsContainer = styled.div`
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 1rem;
	margin-top: 10%;
`;
