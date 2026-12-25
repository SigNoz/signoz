import { Controller, type UseFormReturn } from 'react-hook-form';
import { Infinity as InfinityIcon } from '@signozhq/icons';
import { Input } from '@signozhq/ui/input';
import { Select, SelectItemKind } from '@signozhq/ui/select';
import { Switch } from '@signozhq/ui/switch';

import type { CountUnit, LimitFormValues, LimitWindow } from '../types';

const COUNT_UNIT_ITEMS: {
	type: typeof SelectItemKind.Item;
	value: CountUnit;
	label: string;
}[] = [
	{ type: SelectItemKind.Item, value: 'thousand', label: 'Thousand' },
	{ type: SelectItemKind.Item, value: 'million', label: 'Million' },
	{ type: SelectItemKind.Item, value: 'billion', label: 'Billion' },
];

const NUMBER_FORMAT: Intl.NumberFormatOptions = {
	maximumFractionDigits: 20,
	useGrouping: false,
};

const COPY = {
	day: {
		title: 'Daily limit',
		subtitle: 'Add a limit for data ingested daily',
		countPlaceholder: 'Enter max # of samples/day',
	},
	second: {
		title: 'Per Second limit',
		subtitle: 'Add a limit for data ingested every second',
		countPlaceholder: 'Enter max # of samples/s',
	},
};

interface LimitWindowFieldProps {
	form: UseFormReturn<LimitFormValues>;
	window: LimitWindow;
	usesCount: boolean;
}

function LimitWindowField({
	form: { control, watch },
	window,
	usesCount,
}: LimitWindowFieldProps): JSX.Element {
	const { title, subtitle, countPlaceholder } = COPY[window];
	const enabled = watch(`${window}.enabled`);

	return (
		<div className="limit-window">
			<div className="heading">
				<div className="title">
					{title}
					<div className="limit-enable-disable-toggle">
						<Controller
							control={control}
							name={`${window}.enabled`}
							render={({ field }): JSX.Element => (
								<Switch
									color="primary"
									textPlacement="right"
									aria-label={title}
									testId={`ingestion-limit-${window}-switch`}
									value={field.value}
									onChange={field.onChange}
								/>
							)}
						/>
					</div>
				</div>
				<div className="subtitle">{subtitle}</div>
			</div>
			{!enabled && (
				<div className="no-limit">
					<InfinityIcon size={16} /> NO LIMIT
				</div>
			)}
			{enabled && !usesCount && (
				<div className="limit-input">
					<Controller
						control={control}
						name={`${window}.size`}
						render={({ field }): JSX.Element => (
							<Input.Number
								{...field}
								format={NUMBER_FORMAT}
								suffix="GiB"
								aria-label={title}
								testId={`ingestion-limit-${window}-size`}
							/>
						)}
					/>
				</div>
			)}
			{enabled && usesCount && (
				<div className="limit-input">
					<Controller
						control={control}
						name={`${window}.count`}
						render={({ field }): JSX.Element => (
							<Input.Number
								{...field}
								format={NUMBER_FORMAT}
								placeholder={countPlaceholder}
								aria-label={title}
								testId={`ingestion-limit-${window}-count`}
							/>
						)}
					/>
					<Controller
						control={control}
						name={`${window}.countUnit`}
						render={({ field }): JSX.Element => (
							<Select
								items={COUNT_UNIT_ITEMS}
								value={field.value}
								onChange={field.onChange}
								placeholder="Unit"
								width={110}
								aria-label={`${title} unit`}
								testId={`ingestion-limit-${window}-unit`}
							/>
						)}
					/>
				</div>
			)}
		</div>
	);
}

export default LimitWindowField;
