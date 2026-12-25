import { X } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Input } from '@signozhq/ui/input';

import styles from './VolumeControlToolbar.module.scss';

interface VolumeControlToolbarProps {
	value: string;
	onChange: (value: string) => void;
}

function VolumeControlToolbar({
	value,
	onChange,
}: VolumeControlToolbarProps): JSX.Element {
	return (
		<div className={styles.toolbar}>
			<div className={styles.search}>
				<Input
					placeholder="Search metrics"
					value={value}
					onChange={(e): void => onChange(e.target.value)}
					suffix={
						value ? (
							<Button
								variant="ghost"
								color="secondary"
								size="sm"
								icon
								aria-label="Clear search"
								onClick={(): void => onChange('')}
							>
								<X size={12} />
							</Button>
						) : undefined
					}
					testId="volume-control-search"
				/>
			</div>
		</div>
	);
}

export default VolumeControlToolbar;
