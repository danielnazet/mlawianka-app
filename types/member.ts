export interface AdminTeam {
	id: number;
	name: string;
}

export interface AdminParent {
	id: string;
	first_name: string;
	last_name: string;
	email: string | null;
}

export interface AdminMember {
	id: string;
	first_name: string;
	last_name: string;
	email: string | null;
	birth_year: number | null;
	age: number | null;
	team_id: number | null;
	team: AdminTeam | null;
	parents: AdminParent[];
}

export type AdminMemberRow = Omit<AdminMember, "team" | "parents"> & {
	team: AdminTeam | AdminTeam[] | null;
};

export type ParentChildRelationRow = {
	parent_id: string;
	child_id: string;
};

export type MemberGroupFilter = "all" | "unassigned" | number;
