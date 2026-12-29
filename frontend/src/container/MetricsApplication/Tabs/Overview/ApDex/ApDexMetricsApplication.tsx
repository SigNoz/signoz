import ApDexMetrics from './ApDexMetrics';
import { ApDexDataSwitcherProps } from './types';

function ApDexMetricsApplication(props: ApDexDataSwitcherProps): JSX.Element {
	return <ApDexMetrics {...props} />;
}

export default ApDexMetricsApplication;
