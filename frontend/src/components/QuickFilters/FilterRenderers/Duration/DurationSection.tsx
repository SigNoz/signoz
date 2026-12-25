import {
	ChangeEventHandler,
	Dispatch,
	SetStateAction,
	useCallback,
	useEffect,
	useMemo,
	useState,
} from 'react';
import { Input } from '@signozhq/ui/input';
import { Slider, type SliderRangeValue } from '@signozhq/ui/slider';
import InputPrefixLabel from 'container/QueryBuilder/components/InputPrefixLabel/InputPrefixLabel';
import { getMs } from 'utils/timeUtils';
import useDebouncedFn from 'hooks/useDebouncedFunction';

import { traceFilterKeys } from 'constants/traceFilterKeys';

import { addFilter, FilterType } from './utils';

interface DurationProps {
	selectedFilters: FilterType | undefined;
	setSelectedFilters: Dispatch<SetStateAction<FilterType | undefined>>;
}

export function DurationSection(props: DurationProps): JSX.Element {
	const { setSelectedFilters, selectedFilters } = props;

	const getDuration = useMemo(() => {
		if (selectedFilters?.durationNanoMin || selectedFilters?.durationNanoMax) {
			return {
				minDuration: selectedFilters?.durationNanoMin?.values || '',
				maxDuration: selectedFilters?.durationNanoMax?.values || '',
			};
		}

		if (selectedFilters?.durationNano) {
			return {
				minDuration: getMs(selectedFilters?.durationNano?.values?.[0] || ''),
				maxDuration: getMs(selectedFilters?.durationNano?.values?.[1] || ''),
			};
		}

		return {
			maxDuration: '',
			minDuration: '',
		};
	}, [selectedFilters]);

	const [preMax, setPreMax] = useState<string>('');
	const [preMin, setPreMin] = useState<string>('');

	useEffect(() => {
		setPreMax(getDuration.maxDuration as string);
		setPreMin(getDuration.minDuration as string);
	}, [getDuration]);

	const updateDurationFilter = (min: string, max: string): void => {
		const durationMin = 'durationNanoMin';
		const durationMax = 'durationNanoMax';

		addFilter(durationMin, min, setSelectedFilters, traceFilterKeys.durationNano);
		addFilter(durationMax, max, setSelectedFilters, traceFilterKeys.durationNano);
	};

	const onRangeSliderHandler = (number: [string, string]): void => {
		const [min, max] = number;

		setPreMin(min);
		setPreMax(max);
	};

	const debouncedFunction = useDebouncedFn((min, max) => {
		updateDurationFilter(min as string, max as string);
	}, 1500);

	const onChangeMaxHandler: ChangeEventHandler<HTMLInputElement> = (event) => {
		const { value } = event.target;
		const min = preMin;
		const max = value;

		onRangeSliderHandler([min, max]);
		debouncedFunction(min, max);
	};

	const onChangeMinHandler: ChangeEventHandler<HTMLInputElement> = (event) => {
		const { value } = event.target;
		const min = value;
		const max = preMax;

		onRangeSliderHandler([min, max]);
		debouncedFunction(min, max);
	};

	const onRangeHandler = (value: SliderRangeValue): void => {
		const [min, max] = value;
		updateDurationFilter(min.toString(), max.toString());
	};

	const formatTooltipValue = useCallback(
		(value: number): string => `${value.toString()}ms`,
		[],
	);

	return (
		<div>
			<div className="duration-inputs">
				<Input
					type="number"
					size="md"
					prefix={<InputPrefixLabel text="MIN" />}
					suffix="ms"
					placeholder="0"
					onChange={onChangeMinHandler}
					value={preMin}
					testId="min-input"
				/>
				<Input
					type="number"
					size="md"
					prefix={<InputPrefixLabel text="MAX" />}
					suffix="ms"
					placeholder="100000000"
					onChange={onChangeMaxHandler}
					value={preMax}
					testId="max-input"
				/>
			</div>
			<div className="duration-input-slider">
				<Slider.Range
					min={0}
					max={100000}
					color="primary"
					tooltip
					formatValue={formatTooltipValue}
					onChange={(value): void => {
						const [min, max] = value;
						onRangeSliderHandler([String(min), String(max)]);
					}}
					onAfterChange={onRangeHandler}
					value={[Number(preMin), Number(preMax)]}
				/>
			</div>
		</div>
	);
}
