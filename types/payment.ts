export type PaymentStatus = "unpaid" | "partial" | "paid";

export interface MembershipFeeSettings {
	id: number;
	amount_cents: number;
	due_day: number;
	active: boolean;
	updated_at: string;
}

export interface PaymentTeam {
	id: number;
	name: string;
}

export interface PaymentPlayer {
	id: string;
	first_name: string;
	last_name: string;
	team_id: number | null;
	team: PaymentTeam | null;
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
	player: PaymentPlayer | null;
}

export type PlayerMonthlyFeeRelation = Omit<PlayerMonthlyFee, "player"> & {
	player:
		| (Omit<PaymentPlayer, "team"> & {
				team: PaymentTeam | PaymentTeam[] | null;
		  })
		| (Omit<PaymentPlayer, "team"> & {
				team: PaymentTeam | PaymentTeam[] | null;
		  })[]
		| null;
};

export type ParentPaymentSummary = PlayerMonthlyFee;
