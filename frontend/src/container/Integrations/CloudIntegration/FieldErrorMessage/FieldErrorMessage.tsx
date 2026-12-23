import { Typography } from '@signozhq/ui/typography';
import { FieldError } from 'react-hook-form';

import styles from './FieldErrorMessage.module.scss';

interface FieldErrorMessageProps {
	error?: FieldError;
}

function FieldErrorMessage({
	error,
}: FieldErrorMessageProps): JSX.Element | null {
	if (!error) {
		return null;
	}

	return (
		<span className={styles.fieldError}>
			<Typography
				variant="paragraph"
				size="small"
				weight="regular"
				color="inherit"
				as="span"
				textOverflow="wrap"
				role="alert"
			>
				{error.message}
			</Typography>
		</span>
	);
}

FieldErrorMessage.defaultProps = {
	error: undefined,
};

export default FieldErrorMessage;
