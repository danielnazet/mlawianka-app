import { PaymentStatus, PlayerMonthlyFee } from "../types/payment";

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
