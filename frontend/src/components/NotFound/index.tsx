import { AppLink } from 'lib/router/AppLink';
import NotFoundImage from 'assets/NotFound';
import ROUTES from 'constants/routes';

import { defaultText } from './constant';
import styles from './NotFound.module.scss';

function NotFound({ text = defaultText }: Props): JSX.Element {
	return (
		<div className={styles.container} data-testid="not-found">
			<NotFoundImage />

			<div className={styles.textContainer}>
				<p className={styles.text}>{text}</p>
				<p className={styles.text}>Page Not Found</p>
			</div>

			<AppLink className={styles.button} to={ROUTES.HOME} tabIndex={0}>
				Return Home
			</AppLink>
		</div>
	);
}

interface Props {
	text?: string;
}

NotFound.defaultProps = {
	text: defaultText,
};

export default NotFound;
