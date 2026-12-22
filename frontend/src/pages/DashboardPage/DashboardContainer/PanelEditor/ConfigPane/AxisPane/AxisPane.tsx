import { useEffect, useRef } from 'react';
import { ArrowLeft } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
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
import { primaryAxisSections } from './utils';

import styles from './AxisPane.module.scss';

interface AxisPaneProps {
	/** `PRIMARY_AXIS_ID`, or the id of an entry in `axes.secondary`. */
	axisId: string;
	/** The kind's declared sections. */
	sections: SectionConfig[];
	slotProps: Omit<SectionSlotProps, 'config'>;
	onSave: () => void;
	onBack: () => void;
}

/** One Y axis's form, standing in for the whole config pane until Save or Back. */
function AxisPane({
	axisId,
	sections,
	slotProps,
	onSave,
	onBack,
}: AxisPaneProps): JSX.Element {
	const paneRef = useRef<HTMLElement>(null);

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

	const axes = SECTION_REGISTRY[SectionKind.Axes]?.get(slotProps.spec);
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
					onClick={onBack}
				>
					Back
				</Button>
				<span className={styles.title} data-testid="axis-pane-title">
					{title}
				</span>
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
					variant="solid"
					color="primary"
					testId="axis-pane-save"
					onClick={onSave}
				>
					Save
				</Button>
			</footer>
		</section>
	);
}

export default AxisPane;
