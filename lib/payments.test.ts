/// <reference types="jest" />

import {
	formatCurrency,
	formatPeriodMonth,
	getPaymentStatus,
	parseAmountToCents,
	shiftPeriodMonth,
} from "./payments";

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
});
