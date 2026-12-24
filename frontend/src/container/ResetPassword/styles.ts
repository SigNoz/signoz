import { Form } from 'antd';
import styled from 'styled-components';

export const FormContainer = styled(Form)`
	& .ant-form-item {
		margin-bottom: 0px;
	}
` as unknown as typeof Form;
