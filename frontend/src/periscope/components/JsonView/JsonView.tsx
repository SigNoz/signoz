import { useState } from 'react';
import { Switch } from '@signozhq/ui/switch';
import { Typography } from '@signozhq/ui/typography';
import CodeEditor from 'components/CodeEditor';

import './JsonView.styles.scss';

export interface JsonViewProps {
	data: string;
	height?: string;
	fontSize?: number;
}

function JsonView({
	data,
	height = '575px',
	fontSize = 12,
}: JsonViewProps): JSX.Element {
	const [isWrapWord, setIsWrapWord] = useState(true);

	return (
		<div className="json-view">
			<CodeEditor
				language="json"
				value={data}
				readOnly
				height={height}
				fontSize={fontSize}
				lineHeight={18}
				wrapLines={isWrapWord}
				folding={false}
			/>
			<div className="json-view__footer">
				<div className="json-view__wrap-toggle">
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="inherit"
						as="span"
						textOverflow="wrap"
					>
						Wrap text
					</Typography>
					<Switch
						color="primary"
						textPlacement="right"
						value={isWrapWord}
						onChange={(checked): void => setIsWrapWord(checked)}
					/>
				</div>
			</div>
		</div>
	);
}

export default JsonView;
