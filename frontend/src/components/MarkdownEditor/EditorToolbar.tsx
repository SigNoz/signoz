import { Fragment, type ReactElement, type ReactNode } from 'react';
import {
	Bold,
	CodeXml,
	Heading,
	Image,
	Italic,
	Link,
	List,
	ListOrdered,
	Quote,
	Strikethrough,
	Table,
	Type,
} from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Typography } from '@signozhq/ui/typography';
import cx from 'classnames';

import { READ_ONLY_TOOLTIP } from './constants';
import InsertVariableMenu from './InsertVariableMenu';
import MarkdownHelp from './MarkdownHelp';
import type {
	EditorCommand,
	EditorToolbarLayout,
	EditorVariable,
} from './types';

import styles from './MarkdownEditor.module.scss';

const COMMAND_ICONS: Record<string, ReactElement> = {
	heading: <Heading size={14} />,
	bold: <Bold size={14} />,
	italic: <Italic size={14} />,
	strikethrough: <Strikethrough size={14} />,
	quote: <Quote size={14} />,
	image: <Image size={14} />,
	'bulleted-list': <List size={14} />,
	'numbered-list': <ListOrdered size={14} />,
	link: <Link size={14} />,
	code: <CodeXml size={14} />,
	table: <Table size={14} />,
};

interface EditorToolbarProps {
	formatLabel: string;
	commands: EditorCommand[];
	onRunCommand: (command: EditorCommand) => void;
	variables: EditorVariable[];
	onInsertVariable: (name: string) => void;
	disabled: boolean;
	extra?: ReactNode;
	layout: EditorToolbarLayout;
}

function EditorToolbar({
	formatLabel,
	commands,
	onRunCommand,
	variables,
	onInsertVariable,
	disabled,
	extra,
	layout,
}: EditorToolbarProps): JSX.Element {
	const isDocked = layout === 'docked';

	return (
		<div
			className={cx(styles.toolbar, { [styles.isFloating]: !isDocked })}
			data-testid="markdown-editor-toolbar"
		>
			{isDocked && (
				<>
					<span className={styles.formatChip}>
						<Type size={14} />
						<Typography
							variant="paragraph"
							size="small"
							weight="medium"
							color="main"
							as="span"
							textOverflow="wrap"
						>
							{formatLabel}
						</Typography>
					</span>
					<span className={styles.toolbarDivider} />
				</>
			)}
			<div className={styles.commands}>
				{commands.map((command, index) => (
					<Fragment key={command.id}>
						{index > 0 && command.group !== commands[index - 1].group && (
							<span
								className={styles.toolbarDivider}
								data-testid={`markdown-command-divider-${command.id}`}
							/>
						)}
						<Tooltip title={disabled ? undefined : command.label}>
							<Button
								disabledTooltip={READ_ONLY_TOOLTIP}
								type="button"
								variant="ghost"
								color="secondary"
								size="sm"
								icon
								disabled={disabled}
								aria-label={command.label}
								testId={`markdown-command-${command.id}`}
								onClick={(): void => onRunCommand(command)}
							>
								{COMMAND_ICONS[command.id]}
							</Button>
						</Tooltip>
					</Fragment>
				))}
			</div>
			<div className={styles.toolbarEnd}>
				{extra}
				<InsertVariableMenu
					variables={variables}
					onSelect={onInsertVariable}
					disabled={disabled}
				/>
				{isDocked && <MarkdownHelp />}
			</div>
		</div>
	);
}

export default EditorToolbar;
