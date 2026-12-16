import { ReactNode } from 'react';

export interface InviteMemberRow {
	id: string;
	email: string;
	roleIds: string[];
}

export interface InviteResult {
	email: string;
	success: boolean;
	error?: string;
}

export interface FooterRenderProps {
	submit: () => Promise<InviteResult[]>;
	reset: () => void;
	canSubmit: boolean;
	isSubmitting: boolean;
	touchedCount: number;
}

export interface UseInviteMembersOptions {
	initialRowCount?: number;
	minRows?: number;
	onSuccess?: (results: InviteResult[], rows: InviteMemberRow[]) => void;
	onPartialSuccess?: (results: InviteResult[], rows: InviteMemberRow[]) => void;
	onAllFailed?: (results: InviteResult[], rows: InviteMemberRow[]) => void;
}

export interface UseInviteMembersReturn {
	rows: InviteMemberRow[];
	emailValidity: Record<string, boolean>;
	hasInvalidEmails: boolean;
	hasInvalidRoles: boolean;
	isSubmitting: boolean;
	inviteResults: InviteResult[] | null;
	allInvitedEmails: string[];

	addRow: () => void;
	removeRow: (id: string) => void;
	updateEmail: (id: string, email: string) => void;
	updateRole: (id: string, roleIds: string[]) => void;
	reset: () => void;
	submit: () => Promise<InviteResult[]>;

	touchedRows: InviteMemberRow[];
	failedResults: InviteResult[];
	successResults: InviteResult[];
	canSubmit: boolean;
}

export interface InviteMembersProps {
	className?: string;
	initialRowCount?: number;
	minRows?: number;
	emailPlaceholder?: string;
	showHeader?: boolean;
	showAddButton?: boolean;

	onSuccess?: (results: InviteResult[], rows: InviteMemberRow[]) => void;
	onPartialSuccess?: (results: InviteResult[], rows: InviteMemberRow[]) => void;
	onAllFailed?: (results: InviteResult[], rows: InviteMemberRow[]) => void;

	renderFooter?: (props: FooterRenderProps) => ReactNode;
}
