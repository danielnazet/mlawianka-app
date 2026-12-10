export interface Team {
	id: number;
	name: string;
	coach_id?: string | null;
	is_active?: boolean;
	created_at?: string;
}
