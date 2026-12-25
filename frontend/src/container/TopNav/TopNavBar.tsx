import HeaderRightSection from 'components/HeaderRightSection/HeaderRightSection';

import DateTimeSelector from './DateTimeSelectionV2';

function TopNavBar(): JSX.Element {
	return (
		<div className="top-nav-container">
			<DateTimeSelector showAutoRefresh />
			<HeaderRightSection enableShare enableFeedback enableAnnouncements={false} />
		</div>
	);
}

export default TopNavBar;
