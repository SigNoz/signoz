import { Form } from 'antd';
import styled from 'styled-components';

export const ApplyFormContainer = styled.div`
	&&& {
		padding: 16px;
	}
`;

export const ApplyForm = styled(Form)`
	&&& {
		width: 100%;
	}
` as unknown as typeof Form;

export const LicenseInput = styled(Form.Item)`
	width: 200px;
	&:focus {
		width: 350px;
		input {
			width: 350px;
		}
	}
`;

export const KeyPreview = styled.div`
	padding-left: 0.5em;
	color: #666;
`;
