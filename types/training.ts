export interface Training {
	id: number;
	title: string;
	description?: string | null;
	coach: string;
	time: string;
	starts_at?: string | null;
	location: string;
	team_id: number | null;
	teams?: {
		name: string;
	} | null;
	created_at?: string;
	max_capacity?: number | null;
}
