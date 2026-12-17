import type { TypesUserDTO } from 'api/generated/services/sigNoz.schemas';

export enum TypesUserListSortDTO {
	name = 'name',
	email = 'email',
	created_at = 'created_at',
	updated_at = 'updated_at',
}

export enum TypesUserListOrderDTO {
	asc = 'asc',
	desc = 'desc',
}

export enum TypesUserDSLKeyDTO {
	created_at = 'created_at',
	email = 'email',
	name = 'name',
	status = 'status',
	updated_at = 'updated_at',
}

export type ListUsersParams = {
	query?: string;
	sort?: TypesUserListSortDTO;
	order?: TypesUserListOrderDTO;
	limit?: number;
	offset?: number;
};

export interface TypesListableUserDTO {
	reservedKeywords: TypesUserDSLKeyDTO[];
	total: number;
	users: TypesUserDTO[];
}

export type ListUsers200 = {
	data: TypesListableUserDTO;
	status: string;
};
