import { useState } from 'react';
import getLocalStorageKey from 'api/browser/localstorage/get';
import setLocalStorageKey from 'api/browser/localstorage/set';
import { Button } from '@signozhq/ui/button';
import { Dialog } from '@signozhq/ui/dialog';
import { Typography } from '@signozhq/ui/typography';
import { LOCALSTORAGE } from 'constants/localStorage';

import styles from './TemplatesIntroDialog.module.scss';

const POINTS = [
	'The alert name is the notification title. Variables such as $labels.service.name are filled in when it fires.',
	'The notification message is the body every channel receives, rendered for each one.',
	'Channels no longer carry their own title and body, and summary and description are replaced by the message.',
];

/** Shown once per browser, the first time someone opens an alert form. */
function TemplatesIntroDialog(): JSX.Element {
	const [open, setOpen] = useState(
		() =>
			getLocalStorageKey(LOCALSTORAGE.NOTIFICATION_TEMPLATES_INTRO_SEEN) !==
			'true',
	);

	const dismiss = (): void => {
		setLocalStorageKey(LOCALSTORAGE.NOTIFICATION_TEMPLATES_INTRO_SEEN, 'true');
		setOpen(false);
	};

	return (
		<Dialog
			open={open}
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
				{POINTS.map((point) => (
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
