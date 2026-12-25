import { getDeploymentStage, getDeploymentStageIcon } from './utils';

import Flex from 'periscope/components/Flex/Flex';
import pageStyles from 'container/PipelinePage/PipelinePage.module.scss';

function DeploymentStage({
	deployStatus,
}: {
	deployStatus: string;
}): JSX.Element {
	return (
		<Flex align="center" justify="center" gap="2px">
			{getDeploymentStageIcon(deployStatus)}
			<span className={pageStyles.iconData}>
				{getDeploymentStage(deployStatus)}
			</span>
		</Flex>
	);
}

export default DeploymentStage;
