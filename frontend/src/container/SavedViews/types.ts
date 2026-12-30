import { ReactElement, ReactNode } from 'react';
import type { Link } from '@signozhq/icons';
import type { PopoverHandleType } from '@signozhq/ui/popover';
import type { BrandedPermission } from 'lib/authz/hooks/useAuthZ/types';
import {
	SavedviewtypesSavedViewDTO,
	SavedviewtypesSourceDTO,
} from 'api/generated/services/sigNoz.schemas';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { OptionsQuery } from 'container/OptionsMenu/types';
import { Query } from 'types/api/queryBuilder/queryBuilderData';
import { DataSource } from 'types/common/queryBuilder';

import { SavedViewCreatedFrom } from './events';

export type SavedViewSourcePage = DataSource | 'meter';

export type SavedViewOptions = Pick<
	OptionsQuery,
	'selectColumns' | 'format' | 'maxLines' | 'fontSize'
>;

export interface ToSavedViewSpecArgs {
	query: Query;
	panelType: PANEL_TYPES;
	displayName: string;
	options?: SavedViewOptions;
	color?: string;
}

export interface HasUnsavedViewChangesArgs {
	view: SavedviewtypesSavedViewDTO;
	stagedQuery: Query | null;
	panelType: PANEL_TYPES;
	options?: SavedViewOptions;
	sourcePage: SavedviewtypesSourceDTO;
}

export interface UseLastUsedViewResult {
	getLastUsedViewKey: () => string | undefined;
	setLastUsedView: (id: string, displayName: string) => void;
	clearLastUsedView: () => void;
}

export interface UseActiveSavedViewResult {
	view: SavedviewtypesSavedViewDTO | undefined;
	isLoading: boolean;
	isError: boolean;
	isReadDenied: boolean;
	errorMessage: string | undefined;
	hasUnsavedChanges: boolean;
}

export interface UseSavedViewActionsResult {
	/** `shouldSave: false` opens the view without making it the last used one. */
	selectView: (
		view: SavedviewtypesSavedViewDTO,
		options?: { shouldSave?: boolean },
	) => void;
	revertView: (view: SavedviewtypesSavedViewDTO) => void;
	clearView: () => void;
	/** Clears the open view without logging it, for flows that are not a clear. */
	resetView: () => void;
	createView: (
		displayName: string,
		from: SavedViewCreatedFrom,
	) => Promise<string | undefined>;
	updateView: (view: SavedviewtypesSavedViewDTO) => Promise<boolean>;
	isSaving: boolean;
}

export interface UseRestoreLastUsedViewArgs {
	source: SavedviewtypesSourceDTO;
	selectView: UseSavedViewActionsResult['selectView'];
}

export interface UseHydrateUrlFromViewKeyArgs {
	selectView: UseSavedViewActionsResult['selectView'];
}

export interface UseViewToHydrateReturn {
	view: SavedviewtypesSavedViewDTO | undefined;
	isHydrating: boolean;
	hasFailed: boolean;
	retry: () => void;
}

export interface SavedViewLoadErrorProps {
	onRetry: () => void;
}

export type SaveViewModalMode = 'create' | 'saveAsNew' | 'edit';

export interface SaveViewModalProps {
	mode: SaveViewModalMode;
	initialName?: string;
	isSaving: boolean;
	onClose: () => void;
	// Resolves true when saved; the modal stays open otherwise.
	onSave: (displayName: string) => Promise<boolean>;
}

export interface SaveChangesMenuProps {
	viewId: string;
	disabled: boolean;
	onSaveAsNew: () => void;
	onUpdate: () => void;
}

export interface SavedViewsIconButtonProps {
	title: string;
	icon: ReactElement;
	testId: string;
	color?: 'secondary' | 'warning';
	disabled?: boolean;
	disabledTooltip?: ReactNode;
	checks?: BrandedPermission[];
	onClick?: () => void;
}

export interface UseSavedViewsListResult {
	createdByMe: SavedviewtypesSavedViewDTO[];
	createdByOthers: SavedviewtypesSavedViewDTO[];
	isLoading: boolean;
	isError: boolean;
	refetch: () => void;
}

export interface SavedViewsListSectionProps {
	title: string;
	views: SavedviewtypesSavedViewDTO[];
	activeViewId?: string;
	onSelect: (view: SavedviewtypesSavedViewDTO) => void;
	onClear: () => void;
	onAction: SavedViewsListRowProps['onAction'];
	hover: SavedViewsListRowHoverProps;
	testId: string;
}

export interface SavedViewsListRowProps {
	view: SavedviewtypesSavedViewDTO;
	isActive: boolean;
	onSelect: (view: SavedviewtypesSavedViewDTO) => void;
	onClear: () => void;
	onAction: (
		view: SavedviewtypesSavedViewDTO,
		key: SavedViewRowActionKey,
	) => void;
	hover: SavedViewsListRowHoverProps;
}

export type SavedViewsRowLinkProps = Pick<
	SavedViewsListRowProps,
	'view' | 'isActive' | 'onSelect'
>;

export type SavedViewRowActionKey =
	| 'copyLink'
	| 'copyId'
	| 'editDetails'
	| 'delete';

export interface SavedViewRowActionConfig {
	key: SavedViewRowActionKey;
	label: string;
	icon: typeof Link;
	danger?: boolean;
	hasDividerBefore?: boolean;
	buildPermission?: (id: string) => BrandedPermission;
}

export interface PendingSavedViewAction {
	key: Exclude<SavedViewRowActionKey, 'copyLink' | 'copyId'>;
	view: SavedviewtypesSavedViewDTO;
}

export interface SavedViewsRowButtonProps {
	icon: ReactElement;
	label: string;
	tooltip?: string;
	testId: string;
	onClick?: () => void;
}

export interface SavedViewsRowMenuProps {
	viewId: string;
	onAction: (key: SavedViewRowActionKey) => void;
	onOpen: () => void;
}

export interface DeleteSavedViewDialogProps {
	onCancel: () => void;
	onConfirm: () => Promise<void>;
}

export interface UseSavedViewRowActionsResult {
	copyViewLink: (view: SavedviewtypesSavedViewDTO) => void;
	copyViewId: (view: SavedviewtypesSavedViewDTO) => void;
	renameView: (
		view: SavedviewtypesSavedViewDTO,
		displayName: string,
	) => Promise<boolean>;
	deleteView: (view: SavedviewtypesSavedViewDTO) => Promise<boolean>;
	isRenaming: boolean;
	isDeleting: boolean;
}

/** Carries the id of the view under the pointer. */
export type SavedViewHoverCardHandle = PopoverHandleType<string>;

export interface UseSavedViewHoverCardResult {
	handle: SavedViewHoverCardHandle;
	onRowEnter: (viewId: string, row: HTMLElement) => void;
	onRowLeave: () => void;
	onCardEnter: () => void;
	onCardLeave: () => void;
	close: () => void;
}

export interface SavedViewHoverCardProps {
	handle: SavedViewHoverCardHandle;
	onCardEnter: () => void;
	onCardLeave: () => void;
}

export interface SavedViewHoverCardDetailsProps {
	viewId: string;
	/** `read` is granted on every view, so the view needs no check of its own. */
	canReadAll: boolean;
}

export interface SavedViewsListRowHoverProps {
	onRowEnter: (viewId: string, row: HTMLElement) => void;
	onRowLeave: () => void;
	onMenuOpen: () => void;
}

export interface SavedViewQuerySummary {
	queryName: string;
	expression: string;
	metric?: string;
}

export interface HighlightedQueryPart {
	from: number;
	text: string;
	color?: string;
}

export interface SavedViewsEmptyStateProps {
	isSearching: boolean;
	isSaving: boolean;
	onSave: (displayName: string) => Promise<boolean>;
}

export enum PreservedViewsTypes {
	LOGS = 'logs',
	TRACES = 'traces',
	METRICS = 'metrics',
	METER = 'meter',
}

export type PreservedViewType =
	| PreservedViewsTypes.LOGS
	| PreservedViewsTypes.TRACES
	| PreservedViewsTypes.METRICS
	| PreservedViewsTypes.METER;

export type PreservedViewsInLocalStorage = Partial<
	Record<PreservedViewType, { key: string; value: string }>
>;
