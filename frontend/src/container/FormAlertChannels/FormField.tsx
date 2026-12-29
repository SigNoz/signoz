import { ReactNode } from 'react';
import { CircleHelp } from '@signozhq/icons';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Typography } from '@signozhq/ui/typography';
import { MarkdownRenderer } from 'components/MarkdownRenderer/MarkdownRenderer';

import styles from './FormField.module.scss';

interface FormFieldProps {
	label?: ReactNode;
	help?: ReactNode;
	tooltip?: string;
	required?: boolean;
	error?: string;
	errorTestId?: string;
	/** Why the control is locked, shown on hover. */
	disabledReason?: string;
	htmlFor?: string;
	children: ReactNode;
}

function FormField({
	label,
	help,
	tooltip,
	required,
	error,
	errorTestId,
	disabledReason,
	htmlFor,
	children,
}: FormFieldProps): JSX.Element {
	const hint = tooltip ? (
		<MarkdownRenderer markdownContent={tooltip} variables={{}} />
	) : (
		help
	);

	return (
		<div className={styles.field}>
			{!!label && (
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
					{!!hint && (
						<Tooltip title={hint}>
							<CircleHelp size={12} className={styles.hint} />
						</Tooltip>
					)}
				</label>
			)}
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

export default FormField;
