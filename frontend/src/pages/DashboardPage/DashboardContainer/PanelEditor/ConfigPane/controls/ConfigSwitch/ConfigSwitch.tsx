import type { ReactNode } from 'react';
import { Switch } from '@signozhq/ui/switch';

import ChangedDot from '../ChangedDot/ChangedDot';
import ResetButton from '../ResetButton/ResetButton';

import styles from './ConfigSwitch.module.scss';

interface ConfigSwitchProps {
	testId: string;
	title: string;
	description?: string;
	sketch?: ReactNode;
	changed?: boolean;
	/** Shows Reset under the description while changed. */
	onReset?: () => void;
	/** Short note under the description. */
	aside?: string;
	value: boolean;
	onChange: (checked: boolean) => void;
}

function ConfigSwitch({
	testId,
	title,
	description,
	sketch,
	changed,
	onReset,
	aside,
	value,
	onChange,
}: ConfigSwitchProps): JSX.Element {
	return (
		<div className={styles.card}>
			{sketch}
			<div className={styles.text}>
				<span className={styles.title}>
					{title}
					{changed && <ChangedDot />}
				</span>
				{description && <span className={styles.description}>{description}</span>}
				{aside && <span className={styles.description}>{aside}</span>}
				{changed && onReset && (
					<div>
						<ResetButton onClick={onReset} />
					</div>
				)}
			</div>
			<Switch
				color="primary"
				textPlacement="right"
				testId={testId}
				value={value}
				onChange={onChange}
			/>
		</div>
	);
}

export default ConfigSwitch;
