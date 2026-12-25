import { AppLink } from 'lib/router/AppLink';
import { Button } from '@signozhq/ui/button';
import { Breadcrumb } from '@signozhq/ui/breadcrumb';
import ROUTES from 'constants/routes';
import { IntegrationType } from 'container/Integrations/types';
import { Blocks, LifeBuoy } from '@signozhq/icons';

import './Header.styles.scss';

function Header({ type }: { type: IntegrationType }): JSX.Element {
	return (
		<div className="cloud-header">
			<div className="cloud-header__navigation">
				<Breadcrumb
					testId="cloud-header-breadcrumb"
					items={[
						{
							title: 'Integrations',
							icon: <Blocks size={16} />,
							render: <AppLink to={ROUTES.INTEGRATIONS} />,
						},
						{ title: type },
					]}
				/>
			</div>

			{type === IntegrationType.AWS_SERVICES && (
				<div className="cloud-header__actions">
					<Button
						variant="solid"
						size="sm"
						color="secondary"
						onClick={(): void => {
							window.open(
								'https://signoz.io/blog/native-aws-integrations-with-autodiscovery/',
								'_blank',
							);
						}}
						prefix={<LifeBuoy size={12} />}
					>
						Get Help
					</Button>
				</div>
			)}
		</div>
	);
}

export default Header;
