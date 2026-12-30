import {
	ChangeEvent,
	Dispatch,
	SetStateAction,
	useEffect,
	useMemo,
	useRef,
	useState,
} from 'react';
import { Input as SignozInput } from '@signozhq/ui/input';
import { Select, type SelectItemType } from '@signozhq/ui/select';
import { useGetTenantLicense } from 'hooks/useGetTenantLicense';
import { find } from 'lodash-es';
import { TTTLType } from 'types/api/settings/common';

import {
	convertHoursValueToRelevantUnit,
	TimeUnits,
	TimeUnitsValues,
} from './utils';

function Retention({
	type,
	retentionValue,
	setRetentionValue,
	hide,
	isS3Field = false,
}: RetentionProps): JSX.Element | null {
	// Filter available units based on type and field
	const availableUnits = useMemo(
		() =>
			TimeUnits.filter((option) => {
				if (type === 'logs') {
					// For S3 cold storage fields: only allow Days
					if (isS3Field) {
						return option.value === TimeUnitsValues.day;
					}
					// For total retention: allow Days and Months (not Hours)
					return option.value !== TimeUnitsValues.hr;
				}
				return true;
			}),
		[type, isS3Field],
	);

	// Convert the hours value using only the available units
	const { value: initialValue, timeUnitValue: initialTimeUnitValue } =
		convertHoursValueToRelevantUnit(Number(retentionValue), availableUnits);

	const [selectedTimeUnit, setSelectTimeUnit] = useState(initialTimeUnitValue);
	const [selectedValue, setSelectedValue] = useState<number | null>(
		initialValue,
	);
	const interacted = useRef(false);

	const { isCloudUser: isCloudUserVal } = useGetTenantLicense();

	useEffect(() => {
		if (!interacted.current) {
			setSelectedValue(initialValue);
		}
	}, [initialValue]);

	useEffect(() => {
		if (!interacted.current) {
			setSelectTimeUnit(initialTimeUnitValue);
		}
	}, [initialTimeUnitValue]);

	const testId = `${type}-${isS3Field ? 's3' : 'total'}-retention`;

	const unitItems = useMemo(
		(): SelectItemType[] =>
			availableUnits.map((option) => ({
				type: 'item',
				value: option.value,
				label: option.key,
			})),
		[availableUnits],
	);

	const currentSelectedOption = (option: string): void => {
		const selectedValue = find(availableUnits, (e) => e.value === option)?.value;
		if (selectedValue) {
			setSelectTimeUnit(selectedValue);
		}
	};

	useEffect(() => {
		const inverseMultiplier = find(
			availableUnits,
			(timeUnit) => timeUnit.value === selectedTimeUnit,
		)?.multiplier;
		if (!selectedValue) {
			setRetentionValue(null);
		}
		if (selectedValue && inverseMultiplier) {
			setRetentionValue(selectedValue * (1 / inverseMultiplier));
		}
	}, [selectedTimeUnit, selectedValue, setRetentionValue, availableUnits]);

	const onChangeHandler = (
		e: ChangeEvent<HTMLInputElement>,
		func: Dispatch<SetStateAction<number | null>>,
	): void => {
		interacted.current = true;
		const { value } = e.target;
		const integerValue = parseInt(value, 10);

		if (value.length > 0 && integerValue.toString() === value) {
			const parsedValue = Math.abs(integerValue);
			func(parsedValue);
		}

		if (value.length === 0) {
			func(null);
		}
	};

	if (hide) {
		return null;
	}

	return (
		<div className="retention-input-group">
			<SignozInput
				type="number"
				min={0}
				width={120}
				value={selectedValue && selectedValue >= 0 ? selectedValue : ''}
				disabled={isCloudUserVal}
				disabledTooltip={undefined}
				onChange={(e): void => onChangeHandler(e, setSelectedValue)}
				testId={testId}
			/>
			<Select
				value={selectedTimeUnit}
				items={unitItems}
				placeholder="Unit"
				onChange={currentSelectedOption}
				disabled={isCloudUserVal}
				disabledTooltip={undefined}
				width={100}
				testId={`${testId}-unit`}
			/>
		</div>
	);
}

interface RetentionProps {
	type: TTTLType;
	retentionValue: number | null;
	setRetentionValue: Dispatch<SetStateAction<number | null>>;
	hide: boolean;
	isS3Field?: boolean;
}

Retention.defaultProps = {
	isS3Field: false,
};
export default Retention;
