import styled from 'styled-components';

export const Label = styled.label`
	font-family: var(--label-base-600-font-family), sans-serif;
	font-size: 13px;
	font-weight: 600;
	line-height: 1;
	letter-spacing: -0.065px;
	color: var(--l1-foreground);
	margin-bottom: 12px;
	display: block;
`;

export const FormContainer = styled.form`
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	width: 100%;
`;

export const ParentContainer = styled.div`
	width: 100%;
	display: flex;
	flex-direction: column;
`;
