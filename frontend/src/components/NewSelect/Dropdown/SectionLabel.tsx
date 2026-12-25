import { Info } from '@signozhq/icons';
import TextToolTip from 'components/TextToolTip';

interface SectionLabelProps {
	label: string;
	isDynamicVariable: boolean;
}

function SectionLabel({
	label,
	isDynamicVariable,
}: SectionLabelProps): JSX.Element {
	return (
		<div className="group-label" role="heading" aria-level={2}>
			{label}
			{isDynamicVariable && (
				<TextToolTip
					text="Related values: Filtered by other variable selections. All values: Unfiltered complete list. Learn more"
					url="https://signoz.io/docs/userguide/manage-variables/#dynamic-variable-dropdowns-display-values-in-two-sections"
					urlText="here"
					useFilledIcon={false}
					outlinedIcon={<Info size={14} className="info-icon" />}
				/>
			)}
		</div>
	);
}

export default SectionLabel;
