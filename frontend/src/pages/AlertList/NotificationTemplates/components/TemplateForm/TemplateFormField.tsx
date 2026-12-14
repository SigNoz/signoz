import { ReactNode } from 'react';
import { Typography } from '@signozhq/ui/typography';

import styles from './TemplateForm.module.scss';

interface TemplateFormFieldProps {
	label: string;
	htmlFor?: string;
	required?: boolean;
	error?: string;
	errorTestId: string;
	children: ReactNode;
}

function TemplateFormField({
	label,
	htmlFor,
	required,
	error,
	errorTestId,
	children,
}: TemplateFormFieldProps): JSX.Element {
	return (
		<div className={styles.field}>
			<label className={styles.label} htmlFor={htmlFor}>
				<Typography
					variant="paragraph"
					size="small"
					weight="regular"
					color="inherit"
					as="span"
					textOverflow="wrap"
				>
					{label}
				</Typography>
				{!!required && (
					<span aria-hidden="true" className={styles.required}>
						*
					</span>
				)}
			</label>
			{children}
			{!!error && (
				<Typography
					variant="paragraph"
					size="small"
					weight="regular"
					color="danger"
					as="span"
					textOverflow="wrap"
					testId={errorTestId}
				>
					{error}
				</Typography>
			)}
		</div>
	);
}

TemplateFormField.defaultProps = {
	htmlFor: undefined,
	required: false,
	error: undefined,
};

export default TemplateFormField;
