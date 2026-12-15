export interface Profile {
	id: string;
	first_name: string;
	last_name: string;
	email?: string;
	role: "admin" | "coach" | "player" | "parent" | "fan" | null;
	team_id?: number | null;
	birth_year?: number | null;
	child_first_name?: string | null;
	child_last_name?: string | null;
	age?: number | null;
	child_age?: number | null;
	created_at?: string;
	avatar_url?: string | null;
	push_notifications_enabled?: boolean;
}

export interface ProfileTeam {
	id: number;
	name: string;
}

export interface ProfileChild {
	id: string;
	first_name: string;
	last_name: string;
	team_id?: number | null;
	birth_year?: number | null;
	age?: number | null;
	team: { name: string } | null;
}

export type ProfileChildRelation = Omit<ProfileChild, "team"> & {
	team: { name: string } | { name: string }[] | null;
};
