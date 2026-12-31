import { useState } from 'react';
import getLocalStorageKey from 'api/browser/localstorage/get';
import setLocalStorageKey from 'api/browser/localstorage/set';
import { Button } from '@signozhq/ui/button';
import { Dialog } from '@signozhq/ui/dialog';
import { Typography } from '@signozhq/ui/typography';
import { LOCALSTORAGE } from 'constants/localStorage';

import { INTRO_POINTS } from './constants';

import styles from './TemplatesIntroDialog.module.scss';

/** Shown once per browser, the first time someone opens an alert form. */
function TemplatesIntroDialog(): JSX.Element {
	const [isOpen, setIsOpen] = useState(
		() =>
			getLocalStorageKey(LOCALSTORAGE.NOTIFICATION_TEMPLATES_INTRO_SEEN) !==
			'true',
	);

	const dismiss = (): void => {
		setLocalStorageKey(LOCALSTORAGE.NOTIFICATION_TEMPLATES_INTRO_SEEN, 'true');
		setIsOpen(false);
	};

	return (
		<Dialog
			open={isOpen}
			onClose={dismiss}
			title="Notifications are now written on the alert"
			testId="templates-intro-dialog"
			footerSuffix={
				<Button
					type="button"
					variant="solid"
					color="primary"
					size="md"
					testId="templates-intro-dismiss"
					onClick={dismiss}
				>
					Got it
				</Button>
			}
		>
			<ul className={styles.points}>
				{INTRO_POINTS.map((point) => (
					<li key={point}>
						<Typography
							textOverflow="wrap"
							as="span"
							variant="paragraph"
							size="base"
							weight="regular"
							color="inherit"
						>
							{point}
						</Typography>
					</li>
				))}
			</ul>
		</Dialog>
	);
}

export default TemplatesIntroDialog;
