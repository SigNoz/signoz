import { MouseEventHandler, ReactElement, ReactNode } from 'react';
import { Button } from '@signozhq/ui/button';
import { Dialog, DialogWidthType } from '@signozhq/ui/dialog';
import cx from 'classnames';

interface FooterButtonProps {
	icon?: ReactElement;
	onClick?: MouseEventHandler<HTMLButtonElement>;
	disabled?: boolean;
	loading?: boolean;
}

export interface SignozModalProps {
	open?: boolean;
	title: string;
	children?: ReactNode;
	width?: number;
	className?: string;
	rootClassName?: string;
	/** `null` renders no footer. */
	footer?: ReactNode;
	okText?: string;
	cancelText?: string;
	okButtonProps?: FooterButtonProps & { color?: 'primary' | 'danger' };
	cancelButtonProps?: FooterButtonProps;
	onCancel?: () => void;
	getContainer?: HTMLElement;
}

function toDialogWidth(width: number): DialogWidthType {
	if (width <= 400) {
		return 'narrow';
	}
	return width < 672 ? 'base' : 'wide';
}

function SignozModal({
	open = false,
	title,
	children,
	width = 672,
	className,
	rootClassName,
	footer,
	okText = 'OK',
	cancelText = 'Close',
	okButtonProps,
	cancelButtonProps,
	onCancel,
	getContainer,
}: SignozModalProps): JSX.Element {
	const defaultFooter = (
		<>
			<Button
				variant="outlined"
				color="secondary"
				size="md"
				prefix={cancelButtonProps?.icon}
				onClick={cancelButtonProps?.onClick ?? onCancel}
				disabled={cancelButtonProps?.disabled}
				disabledTooltip={undefined}
				loading={cancelButtonProps?.loading}
			>
				{cancelText}
			</Button>
			<Button
				variant="solid"
				color={okButtonProps?.color ?? 'primary'}
				size="md"
				prefix={okButtonProps?.icon}
				onClick={okButtonProps?.onClick}
				disabled={okButtonProps?.disabled}
				disabledTooltip={undefined}
				loading={okButtonProps?.loading}
			>
				{okText}
			</Button>
		</>
	);

	return (
		<Dialog
			open={open}
			title={title}
			width={toDialogWidth(width)}
			onClose={(): void => onCancel?.()}
			footerSuffix={footer === null ? undefined : <>{footer ?? defaultFooter}</>}
			container={getContainer}
		>
			<div className={cx(rootClassName, className)}>{children}</div>
		</Dialog>
	);
}

export default SignozModal;
