import {
	PaymentStatus,
	PlayerMonthlyFee,
	PlayerMonthlyFeeRelation,
} from "../types/payment";

export const paymentFeeSelect =
	"*, player:profiles!player_monthly_fees_player_id_fkey(id, first_name, last_name, team_id, team:teams!profiles_team_id_fkey(id, name))";

function unwrapRelation<T>(relation: T | T[] | null | undefined): T | null {
	if (Array.isArray(relation)) {
		return relation[0] ?? null;
	}
	return relation ?? null;
}

export function mapPaymentFeeRelation(
	row: PlayerMonthlyFeeRelation,
): PlayerMonthlyFee {
	const player = unwrapRelation(row.player);
	return {
		...row,
		player: player
			? {
					...player,
					team: unwrapRelation(player.team),
				}
			: null,
	};
}

export function formatCurrency(cents: number): string {
	return new Intl.NumberFormat("pl-PL", {
		style: "currency",
		currency: "PLN",
	}).format(cents / 100);
}

export function parseAmountToCents(value: string): number | null {
	const normalized = value.trim().replace(/\s/g, "").replace(",", ".");
	if (!/^\d+([.]\d{1,2})?$/.test(normalized)) {
		return null;
	}

	return Math.round(Number(normalized) * 100);
}

export function getPaymentStatus(
	fee: Pick<PlayerMonthlyFee, "expected_cents" | "paid_cents">,
): PaymentStatus {
	if (fee.paid_cents <= 0) {
		return "unpaid";
	}

	return fee.paid_cents >= fee.expected_cents ? "paid" : "partial";
}

export function getPaymentStatusLabel(status: PaymentStatus): string {
	return {
		unpaid: "Nieopłacone",
		partial: "Częściowo",
		paid: "Opłacone",
	}[status];
}

export function getPaymentSummary<
	T extends Pick<PlayerMonthlyFee, "expected_cents" | "paid_cents">,
>(
	payments: T[],
) {
	const totalExpectedCents = payments.reduce(
		(sum, payment) => sum + payment.expected_cents,
		0,
	);
	const totalPaidCents = payments.reduce(
		(sum, payment) => sum + payment.paid_cents,
		0,
	);
	const paidCount = payments.filter(
		(payment) => getPaymentStatus(payment) === "paid",
	).length;

	return {
		childrenCount: payments.length,
		paidCount,
		dueCount: payments.length - paidCount,
		totalExpectedCents,
		totalPaidCents,
		outstandingCents: Math.max(0, totalExpectedCents - totalPaidCents),
	};
}

export function getPeriodPaymentSummary<
	T extends Pick<
		PlayerMonthlyFee,
		"period_month" | "expected_cents" | "paid_cents"
	>,
>(
	payments: T[],
	periodMonth: string,
) {
	return getPaymentSummary(
		payments.filter((payment) => payment.period_month === periodMonth),
	);
}

export function groupPaymentsByPeriod(
	payments: PlayerMonthlyFee[],
): { periodMonth: string; payments: PlayerMonthlyFee[] }[] {
	const grouped = new Map<string, PlayerMonthlyFee[]>();

	for (const payment of payments) {
		const periodPayments = grouped.get(payment.period_month) ?? [];
		periodPayments.push(payment);
		grouped.set(payment.period_month, periodPayments);
	}

	return Array.from(grouped, ([periodMonth, periodPayments]) => ({
		periodMonth,
		payments: periodPayments.sort(
			(first, second) =>
				`${first.player?.first_name ?? ""} ${first.player?.last_name ?? ""}`.localeCompare(
					`${second.player?.first_name ?? ""} ${second.player?.last_name ?? ""}`,
					"pl",
				),
		),
	})).sort((first, second) =>
		second.periodMonth.localeCompare(first.periodMonth),
	);
}

export function getCurrentPeriodMonth(now = new Date()): string {
	const month = String(now.getMonth() + 1).padStart(2, "0");
	return `${now.getFullYear()}-${month}-01`;
}

export function shiftPeriodMonth(periodMonth: string, offset: number): string {
	const [year, month] = periodMonth.slice(0, 7).split("-").map(Number);
	const shifted = new Date(Date.UTC(year, month - 1 + offset, 1));
	return shifted.toISOString().slice(0, 10);
}

export function formatPeriodMonth(periodMonth: string): string {
	const [year, month] = periodMonth.slice(0, 7).split("-").map(Number);
	return new Intl.DateTimeFormat("pl-PL", {
		month: "long",
		year: "numeric",
		timeZone: "UTC",
	}).format(new Date(Date.UTC(year, month - 1, 1)));
}

export function formatDate(date: string): string {
	const [year, month, day] = date.slice(0, 10).split("-").map(Number);
	return new Intl.DateTimeFormat("pl-PL", {
		day: "2-digit",
		month: "2-digit",
		year: "numeric",
		timeZone: "UTC",
	}).format(new Date(Date.UTC(year, month - 1, day)));
}
