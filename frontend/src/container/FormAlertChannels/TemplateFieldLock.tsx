import { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Tooltip } from '@signozhq/ui/tooltip';

interface TemplateFieldLockProps {
	isLocked: boolean;
	testId: string;
	children: ReactNode;
}

function TemplateFieldLock({
	isLocked,
	testId,
	children,
}: TemplateFieldLockProps): JSX.Element {
	const { t } = useTranslation('channels');

	if (!isLocked) {
		return <>{children}</>;
	}

	return (
		<Tooltip title={t('tooltip_template_field_managed')}>
			<div data-testid={testId}>{children}</div>
		</Tooltip>
	);
}

export default TemplateFieldLock;
