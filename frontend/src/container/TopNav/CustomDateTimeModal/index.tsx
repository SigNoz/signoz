import { Dispatch, SetStateAction, useState } from 'react';
import { Button } from '@signozhq/ui/button';
import { Calendar } from '@signozhq/ui/calendar';
import { Dialog } from '@signozhq/ui/dialog';
import dayjs, { Dayjs } from 'dayjs';

export type DateTimeRangeType = [Dayjs | null, Dayjs | null] | null;

function CustomDateTimeModal({
	visible,
	onCreate,
	onCancel,
	setCustomDTPickerVisible,
}: CustomDateTimeModalProps): JSX.Element {
	const [selectedDate, setDateTime] = useState<DateTimeRangeType>();

	const onOk = (): void => {
		if (selectedDate) {
			onCreate(selectedDate);
			setCustomDTPickerVisible(false);
		}
	};

	return (
		<Dialog
			open={visible}
			title="Chose date and time range"
			onClose={onCancel}
			footerSuffix={
				<>
					<Button variant="outlined" color="secondary" size="md" onClick={onCancel}>
						Cancel
					</Button>
					<Button variant="solid" color="primary" size="md" onClick={onOk}>
						Apply
					</Button>
				</>
			}
		>
			<Calendar
				mode="range"
				selected={{
					from: selectedDate?.[0]?.toDate(),
					to: selectedDate?.[1]?.toDate(),
				}}
				disabled={{ after: dayjs().toDate() }}
				onSelect={(range): void => {
					setDateTime([
						range?.from ? dayjs(range.from) : null,
						range?.to ? dayjs(range.to) : null,
					]);
				}}
			/>
		</Dialog>
	);
}

interface CustomDateTimeModalProps {
	visible: boolean;
	onCreate: (dateTimeRange: DateTimeRangeType) => void;
	onCancel: () => void;
	setCustomDTPickerVisible: Dispatch<SetStateAction<boolean>>;
}

export default CustomDateTimeModal;
