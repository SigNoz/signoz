import { Check, ChevronDown, RefreshCw } from '@signozhq/icons';
import { Checkbox } from '@signozhq/ui/checkbox';
import { Typography } from '@signozhq/ui/typography';
import { Button } from '@signozhq/ui/button';
import { Popover } from '@signozhq/ui/popover';
import { refreshIntervalOptions } from 'container/TopNav/AutoRefreshV2/constants';

import styles from './PublicAutoRefresh.module.scss';

// Reuse the app-wide auto-refresh popover styling.
import 'container/TopNav/AutoRefreshV2/AutoRefreshV2.styles.scss';

interface PublicAutoRefreshProps {
	enabled: boolean;
	/** Selected interval key, e.g. `30s`. */
	interval: string;
	disabled?: boolean;
	disabledTooltip?: string;
	onToggle: (enabled: boolean) => void;
	onIntervalChange: (key: string) => void;
	onRefresh: () => void;
}

// Prop-driven mirror of the app's refresh + auto-refresh cluster (the public viewer owns its
// own time window, not the app's time store).
function PublicAutoRefresh({
	enabled,
	interval,
	disabled = false,
	disabledTooltip,
	onToggle,
	onIntervalChange,
	onRefresh,
}: PublicAutoRefreshProps): JSX.Element {
	return (
		<div className={styles.refreshActions}>
			<div className={styles.refreshButton}>
				<Button
					variant="ghost"
					color="secondary"
					size="md"
					icon
					aria-label="Refresh"
					onClick={onRefresh}
					testId="public-dashboard-refresh"
				>
					<span title="Refresh">
						<RefreshCw size={16} />
					</span>
				</Button>
			</div>
			<Popover
				side="bottom"
				align="end"
				width={187}
				nativeButton
				trigger={
					<Button
						icon
						variant="ghost"
						color="secondary"
						size="md"
						aria-label="Set auto refresh"
						testId="public-dashboard-auto-refresh"
					>
						<span title="Set auto refresh">
							<ChevronDown size={14} />
						</span>
					</Button>
				}
			>
				<div className="auto-refresh-menu">
					<div className="auto-refresh-checkbox">
						<Checkbox
							color="primary"
							disabledTooltip={disabledTooltip}
							onChange={(value): void => onToggle(value === true)}
							value={enabled}
							disabled={disabled}
						>
							Auto Refresh
						</Checkbox>
					</div>
					<div className="refresh-interval-text">
						<Typography
							variant="uppercase"
							size="base"
							weight="medium"
							color={disabled ? 'tertiary' : 'inherit'}
							as="p"
							textOverflow="wrap"
						>
							Refresh Interval
						</Typography>
					</div>
					{refreshIntervalOptions
						.filter((option) => option.label !== 'off')
						.map((option) => (
							<button
								type="button"
								className={styles.intervalOption}
								key={option.label + option.value}
								onClick={(): void => onIntervalChange(option.key)}
							>
								<Typography
									variant="paragraph"
									size="base"
									weight="regular"
									color="inherit"
									as="span"
									textOverflow="visible"
								>
									{option.label}
								</Typography>
								{option.key === interval && enabled ? <Check size={14} /> : null}
							</button>
						))}
				</div>
			</Popover>
		</div>
	);
}

export default PublicAutoRefresh;
