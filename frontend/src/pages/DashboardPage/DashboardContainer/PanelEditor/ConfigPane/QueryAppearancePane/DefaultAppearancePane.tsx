import { useState } from 'react';
import {
	type SectionConfig,
	SectionKind,
} from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';

import EditPane from '../EditPane/EditPane';
import { SECTION_REGISTRY } from '../sectionRegistry';
import { DEFAULT_APPEARANCE_NAME } from '../sections/ChartAppearanceSection/constants';
import SectionSlot, { type SectionSlotProps } from '../SectionSlot/SectionSlot';
import { isDifferent } from '../utils/changes';

import styles from './QueryAppearancePane.module.scss';

interface DefaultAppearancePaneProps {
	/** The kind's declared sections, whose Chart appearance controls gate the fields. */
	sections: SectionConfig[];
	slotProps: Omit<SectionSlotProps, 'config' | 'bare' | 'defaultOpen'>;
	onSave: () => void;
	onDiscard: () => void;
}

/** The panel's own chart appearance, which every query follows until given its own. */
function DefaultAppearancePane({
	sections,
	slotProps,
	onSave,
	onDiscard,
}: DefaultAppearancePaneProps): JSX.Element | null {
	const appearance = SECTION_REGISTRY[SectionKind.ChartAppearance]?.get(
		slotProps.spec,
	);
	const [openedAppearance] = useState(appearance);

	const config = sections.find(
		(section) => section.kind === SectionKind.ChartAppearance,
	);
	if (config?.kind !== SectionKind.ChartAppearance) {
		return null;
	}

	return (
		<EditPane
			testId="default-appearance-pane"
			title={DEFAULT_APPEARANCE_NAME}
			isChanged={isDifferent(appearance, openedAppearance)}
			discardMessage="Your unsaved edits to the panel's appearance will be lost."
			onSave={onSave}
			onDiscard={onDiscard}
		>
			<div className={styles.form}>
				<span className={styles.intro}>
					Used by every query without its own look.
				</span>
				<SectionSlot
					bare
					{...slotProps}
					// Without its queries the section shows the fields, not the list.
					config={{
						...config,
						controls: { ...config.controls, queries: undefined },
					}}
				/>
			</div>
		</EditPane>
	);
}

export default DefaultAppearancePane;
