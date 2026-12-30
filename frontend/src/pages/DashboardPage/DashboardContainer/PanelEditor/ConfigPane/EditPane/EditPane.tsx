import {
	type ReactNode,
	useCallback,
	useEffect,
	useRef,
	useState,
} from 'react';
import { ArrowLeft } from '@signozhq/icons';
import { AlertDialog } from '@signozhq/ui/alert-dialog';
import { Button } from '@signozhq/ui/button';
import { Typography } from '@signozhq/ui/typography';

import styles from './EditPane.module.scss';

interface EditPaneProps {
	testId: string;
	title: string;
	/** Shown before the title. */
	marker?: ReactNode;
	/** Whether Back has edits to lose, so asks first. */
	isChanged: boolean;
	discardMessage: string;
	/** Why it can't be saved yet; unset lets it. */
	saveBlockedReason?: string;
	onSave: () => void;
	onDiscard: () => void;
	children: ReactNode;
}

/** A form standing in for the whole config pane until Save or Back. */
function EditPane({
	testId,
	title,
	marker,
	isChanged,
	discardMessage,
	saveBlockedReason,
	onSave,
	onDiscard,
	children,
}: EditPaneProps): JSX.Element {
	const paneRef = useRef<HTMLElement>(null);
	const [isDiscardPromptOpen, setIsDiscardPromptOpen] = useState(false);

	const handleBack = useCallback((): void => {
		if (isChanged) {
			setIsDiscardPromptOpen(true);
			return;
		}
		onDiscard();
	}, [isChanged, onDiscard]);

	const handleKeepEditing = useCallback(
		(): void => setIsDiscardPromptOpen(false),
		[],
	);

	// The config pane is hidden meanwhile, so focus follows the slide and returns after it.
	// preventScroll: focusing a pane still off to the side would scroll it into view.
	useEffect(() => {
		const opener = document.activeElement;
		paneRef.current?.focus({ preventScroll: true });
		return (): void => {
			// Focusing a disabled button would open its tooltip.
			if (
				opener instanceof HTMLElement &&
				opener.getAttribute('aria-disabled') !== 'true'
			) {
				opener.focus({ preventScroll: true });
			}
		};
	}, []);

	return (
		<section
			ref={paneRef}
			tabIndex={-1}
			className={styles.pane}
			aria-label={title}
			data-testid={testId}
		>
			<header className={styles.header}>
				<Button
					size="sm"
					type="button"
					variant="ghost"
					color="secondary"
					icon
					aria-label="Back without saving"
					testId={`${testId}-back`}
					onClick={handleBack}
				>
					<ArrowLeft size={14} />
				</Button>
				{marker}
				<Typography
					variant="paragraph"
					size="base"
					weight="regular"
					color="main"
					as="span"
					display="block"
					textOverflow="ellipsis"
					minWidth={0}
					testId={`${testId}-title`}
				>
					{title}
				</Typography>
			</header>
			<div className={styles.body}>{children}</div>
			<footer className={styles.footer}>
				<Button
					size="md"
					type="button"
					variant="outlined"
					color="secondary"
					width="100%"
					testId={`${testId}-discard`}
					onClick={onDiscard}
				>
					Discard
				</Button>
				<Button
					size="md"
					type="button"
					variant="solid"
					color="primary"
					width="100%"
					testId={`${testId}-save`}
					disabled={Boolean(saveBlockedReason)}
					disabledTooltip={saveBlockedReason}
					onClick={onSave}
				>
					Save
				</Button>
			</footer>
			<AlertDialog
				open={isDiscardPromptOpen}
				title="Discard changes?"
				color="danger"
				confirmText="Discard"
				cancelText="Keep editing"
				onConfirm={onDiscard}
				onCancel={handleKeepEditing}
				testId={`${testId}-discard-prompt`}
			>
				{discardMessage}
			</AlertDialog>
		</section>
	);
}

export default EditPane;
