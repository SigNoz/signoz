import { Tooltip } from '@signozhq/ui/tooltip';

import { TagContainer, TagLabel, TagValue } from './style';

import './OptionRenderer.styles.scss';

function OptionRenderer({
	label,
	value,
	dataType,
	type,
}: OptionRendererProps): JSX.Element {
	return (
		<span className="option">
			{type ? (
				<Tooltip title={`${value}`} side="top" align="start">
					<div className="selectOptionContainer">
						<div className="option-value">{value}</div>
						<div className="option-meta-data-container">
							<TagContainer>
								<TagLabel>Type: </TagLabel>
								<TagValue>{type}</TagValue>
							</TagContainer>
							<TagContainer>
								<TagLabel>Data type: </TagLabel>
								<TagValue>{dataType}</TagValue>
							</TagContainer>
						</div>
					</div>
				</Tooltip>
			) : (
				<Tooltip title={label} side="top" align="start">
					<span>{label}</span>
				</Tooltip>
			)}
		</span>
	);
}

interface OptionRendererProps {
	label: string;
	value: string;
	dataType: string | undefined;
	type: string;
}

export default OptionRenderer;
