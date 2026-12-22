import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft } from '@signozhq/icons';
import { AlertDialog } from '@signozhq/ui/alert-dialog';
import { Button } from '@signozhq/ui/button';
import { Typography } from '@signozhq/ui/typography';
import {
	type SectionConfig,
	SectionKind,
} from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';
import { PRIMARY_AXIS_ID } from 'pages/DashboardPage/DashboardContainer/Panels/utils/axes/constants';

import { SECTION_REGISTRY } from '../sectionRegistry';
import {
	primaryAxisName,
	secondaryAxisName,
} from '../sections/AxesSection/secondaryAxes';
import SectionSlot, { type SectionSlotProps } from '../SectionSlot/SectionSlot';
import SecondaryAxisSections from './SecondaryAxisSections';
import { isAxisChanged, primaryAxisSections } from './utils';

import styles from './AxisPane.module.scss';

interface AxisPaneProps {
	/** `PRIMARY_AXIS_ID`, or the id of an entry in `axes.secondary`. */
	axisId: string;
	/** The kind's declared sections. */
	sections: SectionConfig[];
	slotProps: Omit<SectionSlotProps, 'config'>;
	onSave: () => void;
	onDiscard: () => void;
}

/** One Y axis's form, standing in for the whole config pane until Save or Back. */
function AxisPane({
	axisId,
	sections,
	slotProps,
	onSave,
	onDiscard,
}: AxisPaneProps): JSX.Element {
	const paneRef = useRef<HTMLElement>(null);
	const { spec } = slotProps;
	const [openedSpec] = useState(spec);
	const [isDiscardPromptOpen, setIsDiscardPromptOpen] = useState(false);

	const handleBack = useCallback((): void => {
		if (isAxisChanged(spec, openedSpec, axisId)) {
			setIsDiscardPromptOpen(true);
			return;
		}
		onDiscard();
	}, [spec, openedSpec, axisId, onDiscard]);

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
			if (opener instanceof HTMLElement) {
				opener.focus({ preventScroll: true });
			}
		};
	}, []);

	const axes = SECTION_REGISTRY[SectionKind.Axes]?.get(spec);
	const secondary = axes?.secondary ?? [];
	const index = secondary.findIndex((axis) => axis.id === axisId);
	const isPrimary = axisId === PRIMARY_AXIS_ID;
	const title = isPrimary
		? primaryAxisName(axes)
		: secondaryAxisName(secondary[index], index);

	return (
		<section
			ref={paneRef}
			tabIndex={-1}
			className={styles.pane}
			aria-label={title}
			data-testid="axis-pane"
		>
			<header className={styles.header}>
				<Button
					size="sm"
					type="button"
					variant="ghost"
					color="secondary"
					prefix={<ArrowLeft size={14} />}
					aria-label="Back without saving"
					testId="axis-pane-back"
					onClick={handleBack}
				>
					Back
				</Button>
				<Typography
					variant="paragraph"
					size="base"
					weight="regular"
					color="main"
					as="span"
					display="block"
					textOverflow="ellipsis"
					minWidth={0}
					testId="axis-pane-title"
				>
					{title}
				</Typography>
			</header>
			<div className={styles.body}>
				{isPrimary ? (
					primaryAxisSections(sections).map((config) => (
						<SectionSlot
							key={config.kind}
							{...slotProps}
							config={config}
							defaultOpen
						/>
					))
				) : (
					<SecondaryAxisSections
						index={index}
						sections={sections}
						slotProps={slotProps}
					/>
				)}
			</div>
			<footer className={styles.footer}>
				<Button
					size="md"
					type="button"
					variant="outlined"
					color="secondary"
					width="100%"
					testId="axis-pane-discard"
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
					testId="axis-pane-save"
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
				testId="axis-pane-discard-prompt"
			>
				Your unsaved edits to this axis will be lost.
			</AlertDialog>
		</section>
	);
}

export default AxisPane;
