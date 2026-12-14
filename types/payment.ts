export type PaymentStatus = "unpaid" | "partial" | "paid";

export interface MembershipFeeSettings {
	id: number;
	amount_cents: number;
	due_day: number;
	active: boolean;
	updated_at: string;
}

export interface PlayerMonthlyFee {
	id: number;
	player_id: string;
	period_month: string;
	expected_cents: number;
	paid_cents: number;
	due_date: string;
	paid_at: string | null;
	note: string | null;
	recorded_by: string | null;
	created_at: string;
	updated_at: string;
	player?: {
		id?: string;
		first_name: string;
		last_name: string;
		team_id?: number | null;
		teams?: { name: string } | { name: string }[] | null;
	} | null;
}

export interface ParentPaymentSummary extends PlayerMonthlyFee {
	player: {
		id: string;
		first_name: string;
		last_name: string;
	};
}
