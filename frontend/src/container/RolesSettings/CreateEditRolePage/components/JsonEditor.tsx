import {
	forwardRef,
	useCallback,
	useEffect,
	useImperativeHandle,
	useState,
	useRef,
} from 'react';
import { useCopyToClipboard } from 'react-use';
import { Color } from '@signozhq/design-tokens';
import { Check, Copy } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Typography } from '@signozhq/ui/typography';
import type { AuthtypesTransactionGroupDTO } from 'api/generated/services/sigNoz.schemas';
import CodeEditor, { type CodeEditorError } from 'components/CodeEditor';
import { useIsDarkMode } from 'hooks/useDarkMode';

import {
	transformResourcePermissionsToTransactionGroups,
	transformTransactionGroupsToResourcePermissions,
} from '../../hooks/useRolePermissions';
import {
	PERMISSION_SNIPPETS,
	shouldProvideCompletions,
	TRANSACTION_GROUP_SCHEMA,
} from './jsonSchema.config';

import styles from './JsonEditor.module.scss';
import { JsonEditorProps, JsonEditorRef } from './JsonEditor.types';

const JsonEditor = forwardRef<JsonEditorRef, JsonEditorProps>(
	function JsonEditor({ resources, mode, onChange, onValidityChange }, ref) {
		const isDarkMode = useIsDarkMode();
		const [copyState, copyToClipboard] = useCopyToClipboard();
		const [copied, setCopied] = useState(false);
		const [parseError, setParseError] = useState<string | null>(null);
		const [schemaErrors, setSchemaErrors] = useState<string[]>([]);
		const [jsonBuffer, setJsonBuffer] = useState<string>(() => {
			const transactionGroups =
				transformResourcePermissionsToTransactionGroups(resources);
			return JSON.stringify(transactionGroups, null, 2);
		});
		const prevModeRef = useRef(mode);

		const hasError = parseError !== null || schemaErrors.length > 0;

		useImperativeHandle(ref, () => ({
			hasParseError: (): boolean => hasError,
		}));

		useEffect(() => {
			onValidityChange?.(hasError);
		}, [hasError, onValidityChange]);

		// Reinitialize buffer when switching from interactive to json mode
		useEffect(() => {
			const wasInteractive = prevModeRef.current === 'interactive';
			const isNowJson = mode === 'json';

			if (wasInteractive && isNowJson) {
				const transactionGroups =
					transformResourcePermissionsToTransactionGroups(resources);
				setJsonBuffer(JSON.stringify(transactionGroups, null, 2));
				setParseError(null);
			}

			prevModeRef.current = mode;
		}, [mode, resources]);

		const handleEditorChange = useCallback(
			(value: string): void => {
				if (!value) {
					return;
				}

				setJsonBuffer(value);

				try {
					const parsed = JSON.parse(value) as AuthtypesTransactionGroupDTO[];
					const resourcePermissions =
						transformTransactionGroupsToResourcePermissions(parsed);
					setParseError(null);
					onChange(resourcePermissions);
				} catch (err) {
					setParseError(err instanceof Error ? err.message : 'Invalid JSON format');
				}
			},
			[onChange],
		);

		const handleErrorsChange = useCallback(
			(errors: CodeEditorError[]): void =>
				setSchemaErrors(
					errors.map(({ line, message }) => `Line ${line}: ${message}`),
				),
			[],
		);

		useEffect(() => {
			if (copyState.value) {
				setCopied(true);
				const timer = setTimeout(() => setCopied(false), 1500);
				return (): void => clearTimeout(timer);
			}
			return undefined;
		}, [copyState]);

		const handleCopy = useCallback((): void => {
			copyToClipboard(jsonBuffer);
		}, [copyToClipboard, jsonBuffer]);

		return (
			<div className={styles.jsonEditor} data-testid="json-editor">
				<div className={styles.jsonEditorContainer}>
					<div className={styles.copyButton}>
						<Tooltip title={copied ? 'Copied!' : 'Copy JSON'}>
							<Button
								color="secondary"
								variant="ghost"
								size="sm"
								onClick={handleCopy}
								icon
								aria-label={copied ? 'Copied' : 'Copy JSON'}
							>
								{copied ? (
									<Check size={14} color={Color.BG_FOREST_400} />
								) : (
									<Copy
										size={14}
										color={isDarkMode ? Color.BG_VANILLA_400 : Color.TEXT_INK_400}
									/>
								)}
							</Button>
						</Tooltip>
					</div>
					<CodeEditor
						language="json"
						value={jsonBuffer}
						onChange={handleEditorChange}
						jsonSchema={TRANSACTION_GROUP_SCHEMA}
						snippets={PERMISSION_SNIPPETS}
						canInsertSnippet={shouldProvideCompletions}
						onErrorsChange={handleErrorsChange}
					/>
				</div>
				<div className={styles.jsonEditorErrorWrapper}>
					{parseError && (
						<div className={styles.jsonEditorError} data-testid="json-editor-error">
							<Typography
								variant="paragraph"
								size="base"
								weight="medium"
								color="inherit"
								as="span"
								textOverflow="wrap"
							>
								Parse Error:
							</Typography>
							<Typography
								variant="code"
								size="base"
								weight="regular"
								color="inherit"
								as="span"
								textOverflow="wrap"
							>
								{parseError}
							</Typography>
						</div>
					)}
					{!parseError && schemaErrors.length > 0 && (
						<div
							className={styles.jsonEditorError}
							data-testid="json-editor-schema-error"
						>
							<Typography
								variant="paragraph"
								size="base"
								weight="medium"
								color="inherit"
								as="span"
								textOverflow="wrap"
							>
								Schema Error:
							</Typography>
							<Typography
								variant="code"
								size="base"
								weight="regular"
								color="inherit"
								as="span"
								textOverflow="wrap"
							>
								{schemaErrors[0]}
								{schemaErrors.length > 1 && ` (+${schemaErrors.length - 1} more)`}
							</Typography>
						</div>
					)}
				</div>
			</div>
		);
	},
);

export default JsonEditor;
