import { useCallback } from 'react';
import { Select } from '@signozhq/ui/select';
import logEvent from 'api/common/logEvent';
import { toDateFormatStyle } from 'hooks/useTimezoneFormatter/dateFormatStyle';
import { useDateFormatStore } from 'hooks/useTimezoneFormatter/useDateFormatStore';

import { DATE_FORMAT_OPTIONS } from './constants';

function DateFormatPreference(): JSX.Element {
	const dateFormatStyle = useDateFormatStore((s) => s.dateFormatStyle);
	const setDateFormatStyle = useDateFormatStore((s) => s.setDateFormatStyle);

	const handleChange = useCallback(
		(value: string): void => {
			const style = toDateFormatStyle(value);
			if (!style) {
				return;
			}
			setDateFormatStyle(style);
			void logEvent('Account Settings: Date format changed', {
				dateFormat: style,
			});
		},
		[setDateFormatStyle],
	);

	return (
		<div className="user-preference-section-content-item">
			<div className="user-preference-section-content-item-title-action">
				Date format
				<Select
					items={DATE_FORMAT_OPTIONS}
					placeholder="Date format"
					width={200}
					value={dateFormatStyle}
					onChange={handleChange}
					testId="date-format-select"
				/>
			</div>

			<div className="user-preference-section-content-item-description">
				Choose how dates are written in timestamps. Default keeps the format each
				page uses today.
			</div>
		</div>
	);
}

export default DateFormatPreference;
