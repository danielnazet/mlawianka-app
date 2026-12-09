export interface NewsItem {
	id: number;
	title: string;
	content: string;
	created_at: string;
	is_public: boolean;
	image_url?: string | null;
	images?: string[] | null;
	is_important?: boolean;
	youtube_url?: string | null;
	target_team_ids?: number[] | null;
}

export interface AnnouncementItem {
	id: number;
	sender_id?: string | null;
	title: string;
	content: string;
	created_at: string;
	sender: {
		first_name: string;
		last_name: string;
		role?: string | null;
	} | null;
	team_id: number | null;
	target_team_ids?: number[] | null;
}
