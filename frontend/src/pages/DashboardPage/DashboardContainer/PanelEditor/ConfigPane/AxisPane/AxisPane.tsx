import { useState } from 'react';
import {
	type SectionConfig,
	SectionKind,
} from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';
import { PRIMARY_AXIS_ID } from 'pages/DashboardPage/DashboardContainer/Panels/utils/axes/constants';

import EditPane from '../EditPane/EditPane';
import { SECTION_REGISTRY } from '../sectionRegistry';
import { NO_SERIES_HINT } from '../sections/AxesSection/options';
import {
	primaryAxisName,
	secondaryAxisName,
} from '../sections/AxesSection/secondaryAxes';
import SectionSlot, { type SectionSlotProps } from '../SectionSlot/SectionSlot';
import SecondaryAxisSections from './SecondaryAxisSections';
import { isAxisChanged, primaryAxisSections } from './utils';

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
	const { spec } = slotProps;
	const [openedSpec] = useState(spec);

	const axes = SECTION_REGISTRY[SectionKind.Axes]?.get(spec);
	const secondary = axes?.secondary ?? [];
	const index = secondary.findIndex((axis) => axis.id === axisId);
	const isPrimary = axisId === PRIMARY_AXIS_ID;
	const title = isPrimary
		? primaryAxisName(axes)
		: secondaryAxisName(secondary[index], index);

	return (
		<EditPane
			testId="axis-pane"
			title={title}
			isChanged={isAxisChanged(spec, openedSpec, axisId)}
			discardMessage="Your unsaved edits to this axis will be lost."
			saveBlockedReason={
				!isPrimary && secondary[index].series.length === 0
					? NO_SERIES_HINT
					: undefined
			}
			onSave={onSave}
			onDiscard={onDiscard}
		>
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
		</EditPane>
	);
}

export default AxisPane;
