/// <reference types="jest" />

import {
	formatCurrency,
	formatPeriodMonth,
	getPeriodPaymentSummary,
	getPaymentSummary,
	getPaymentStatus,
	groupPaymentsByPeriod,
	mapPaymentFeeRelation,
	parseAmountToCents,
	paymentFeeSelect,
	shiftPeriodMonth,
} from "./payments";
import { PlayerMonthlyFeeRelation } from "../types/payment";

describe("membership fee helpers", () => {
	it("parses PLN values as integer cents", () => {
		expect(parseAmountToCents("120")).toBe(12000);
		expect(parseAmountToCents("120,50")).toBe(12050);
		expect(parseAmountToCents("120.5")).toBe(12050);
		expect(parseAmountToCents("-5")).toBeNull();
		expect(parseAmountToCents("12,345")).toBeNull();
	});

	it("formats currency and periods in Polish", () => {
		expect(formatCurrency(12050)).toContain("120,50");
		expect(formatPeriodMonth("2026-12-01")).toContain("grudzień 2026");
	});

	it("derives unpaid, partial and paid states", () => {
		expect(getPaymentStatus({ expected_cents: 10000, paid_cents: 0 })).toBe("unpaid");
		expect(getPaymentStatus({ expected_cents: 10000, paid_cents: 5000 })).toBe("partial");
		expect(getPaymentStatus({ expected_cents: 10000, paid_cents: 10000 })).toBe("paid");
	});

	it("shifts month periods across years", () => {
		expect(shiftPeriodMonth("2026-12-01", 1)).toBe("2027-01-01");
		expect(shiftPeriodMonth("2026-01-01", -1)).toBe("2025-12-01");
	});

	it("summarizes paid and outstanding amounts", () => {
		const summary = getPaymentSummary([
			{
				id: 1,
				player_id: "player-1",
				period_month: "2026-12-01",
				expected_cents: 10000,
				paid_cents: 10000,
				due_date: "2026-12-10",
				paid_at: null,
				note: null,
				recorded_by: null,
				created_at: "2026-12-01T00:00:00Z",
				updated_at: "2026-12-01T00:00:00Z",
				player: null,
			},
			{
				id: 2,
				player_id: "player-2",
				period_month: "2026-12-01",
				expected_cents: 10000,
				paid_cents: 2500,
				due_date: "2026-12-10",
				paid_at: null,
				note: null,
				recorded_by: null,
				created_at: "2026-12-01T00:00:00Z",
				updated_at: "2026-12-01T00:00:00Z",
				player: null,
			},
		]);

		expect(summary).toEqual({
			childrenCount: 2,
			paidCount: 1,
			dueCount: 1,
			totalExpectedCents: 20000,
			totalPaidCents: 12500,
			outstandingCents: 7500,
		});
	});

	it("summarizes only fees from the requested month", () => {
		const summary = getPeriodPaymentSummary(
			[
				{
					period_month: "2026-12-01",
					expected_cents: 10000,
					paid_cents: 4000,
				},
				{
					period_month: "2026-12-01",
					expected_cents: 10000,
					paid_cents: 10000,
				},
				{
					period_month: "2026-11-01",
					expected_cents: 10000,
					paid_cents: 500,
				},
			],
			"2026-12-01",
		);

		expect(summary).toEqual({
			childrenCount: 2,
			paidCount: 1,
			dueCount: 1,
			totalExpectedCents: 20000,
			totalPaidCents: 14000,
			outstandingCents: 6000,
		});
	});

	it("groups payment history from newest to oldest month", () => {
		const basePayment = {
			player_id: "player-1",
			expected_cents: 10000,
			paid_cents: 0,
			due_date: "2026-12-10",
			paid_at: null,
			note: null,
			recorded_by: null,
			created_at: "2026-12-01T00:00:00Z",
			updated_at: "2026-12-01T00:00:00Z",
			player: null,
		};

		const grouped = groupPaymentsByPeriod([
			{ ...basePayment, id: 1, period_month: "2026-11-01" },
			{ ...basePayment, id: 2, period_month: "2026-12-01" },
		]);

		expect(grouped.map(({ periodMonth }) => periodMonth)).toEqual([
			"2026-12-01",
			"2026-11-01",
		]);
	});

	it("selects the player's team through its named foreign key", () => {
		expect(paymentFeeSelect).toContain(
			"team:teams!profiles_team_id_fkey(id, name)",
		);
		expect(paymentFeeSelect).not.toContain("teams(name)");
		expect(paymentFeeSelect).toContain("!player_monthly_fees_player_id_fkey");
	});

	it("normalizes nullable and array payment relations", () => {
		const baseFee: Omit<PlayerMonthlyFeeRelation, "player"> = {
			id: 1,
			player_id: "player-1",
			period_month: "2026-12-01",
			expected_cents: 10000,
			paid_cents: 2500,
			due_date: "2026-12-10",
			paid_at: "2026-12-05T12:00:00+00:00",
			note: null,
			recorded_by: "admin-1",
			created_at: "2026-12-01T12:00:00+00:00",
			updated_at: "2026-12-05T12:00:00+00:00",
		};

		const mapped = mapPaymentFeeRelation({
			...baseFee,
			player: [
				{
					id: "player-1",
					first_name: "Jan",
					last_name: "Kowalski",
					team_id: 3,
					team: [{ id: 3, name: "Senior" }],
				},
			],
		});
		const missingPlayer = mapPaymentFeeRelation({ ...baseFee, player: null });
		const missingTeam = mapPaymentFeeRelation({
			...baseFee,
			player: {
				id: "player-1",
				first_name: "Jan",
				last_name: "Kowalski",
				team_id: null,
				team: null,
			},
		});

		expect(mapped.player?.team).toEqual({ id: 3, name: "Senior" });
		expect(getPaymentStatus(mapped)).toBe("partial");
		expect(missingPlayer.player).toBeNull();
		expect(missingTeam.player?.team).toBeNull();
	});
});
