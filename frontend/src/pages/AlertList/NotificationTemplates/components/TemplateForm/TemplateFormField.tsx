import { ReactNode } from 'react';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Typography } from '@signozhq/ui/typography';

import styles from './TemplateForm.module.scss';

interface TemplateFormFieldProps {
	label: string;
	htmlFor?: string;
	required?: boolean;
	error?: string;
	errorTestId: string;
	/** Why the control is locked, shown on hover. */
	disabledReason?: string;
	children: ReactNode;
}

function TemplateFormField({
	label,
	htmlFor,
	required,
	error,
	errorTestId,
	disabledReason,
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
			{/* A Tooltip collects the ones inside it, so only a locked field gets one. */}
			{disabledReason ? (
				<Tooltip title={disabledReason} align="start">
					<div>{children}</div>
				</Tooltip>
			) : (
				children
			)}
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
	disabledReason: undefined,
};

export default TemplateFormField;
