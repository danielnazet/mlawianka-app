/// <reference types="jest" />

import {
	compareScheduleDates,
	createScheduleDateFromKey,
	createTrainingDateTimePayload,
	formatCalendarMonthLabel,
	formatTrainingDateTime,
	getCalendarMonthDays,
	getEventDateKey,
	parseLegacyTrainingTime,
	parseScheduleDate,
	parseTrainingDateForForm,
	roundScheduleDateToHalfHour,
	setScheduleTime,
	setTrainingDateFromKey,
	shiftCalendarMonth,
} from "./schedule";

describe("legacy training dates", () => {
	it("parses a date-only ISO value as midnight in Warsaw", () => {
		expect(parseLegacyTrainingTime("2026-12-15")?.toISOString()).toBe(
			"2026-12-14T23:00:00.000Z",
		);
	});

	it("parses ISO timestamps with an explicit offset", () => {
		expect(parseLegacyTrainingTime("2026-12-15T17:30:00+01:00")?.toISOString()).toBe(
			"2026-12-15T16:30:00.000Z",
		);
	});

	it.each(["15.12.2026 17:30", "15/12/2026 17:30"])(
		"parses numeric Polish date %s",
		(value) => {
			const date = parseLegacyTrainingTime(value);
			expect(formatTrainingDateTime(date!)).toBe(
				"Wtorek, 15 grudnia 2026 17:30",
			);
		},
	);

	it("parses a Polish month name and uses the supplied current year", () => {
		const date = parseLegacyTrainingTime("Poniedziałek, 14 grudnia 17:00", 2026);
		expect(formatTrainingDateTime(date!)).toBe(
			"Poniedziałek, 14 grudnia 2026 17:00",
		);
	});

	it("rejects invalid and date-less legacy values", () => {
		expect(parseLegacyTrainingTime("31.02.2026 17:00")).toBeNull();
		expect(parseLegacyTrainingTime("2026-02-31T17:00:00+01:00")).toBeNull();
		expect(parseLegacyTrainingTime("15/12/2026 25:99")).toBeNull();
		expect(parseLegacyTrainingTime("15.12/2026 17:00")).toBeNull();
		expect(parseLegacyTrainingTime("Poniedziałek 17:00-18:30")).toBeNull();
	});
});

describe("training date form", () => {
	it("normalizes a picker selection and creates both persisted values", () => {
		const selectedDate = parseLegacyTrainingTime(
			"2026-12-15T17:38:00+01:00",
		)!;

		const date = roundScheduleDateToHalfHour(selectedDate);

		expect(formatTrainingDateTime(date)).toBe(
			"Wtorek, 15 grudnia 2026 17:30",
		);
		expect(createTrainingDateTimePayload(date)).toEqual({
			starts_at: "2026-12-15T16:30:00.000Z",
			time: "Wtorek, 15 grudnia 2026 17:30",
		});
	});

	it("rejects an invalid date payload", () => {
		expect(createTrainingDateTimePayload(new Date("invalid"))).toBeNull();
		expect(createTrainingDateTimePayload(null)).toBeNull();
	});

	it("uses the selected schedule day for a date-less legacy record", () => {
		const date = parseTrainingDateForForm(
			{ starts_at: null, time: "Poniedziałek 17:00" },
			"2026-12-14",
		);

		expect(formatTrainingDateTime(date!)).toBe(
			"Poniedziałek, 14 grudnia 2026 17:00",
		);
	});

	it("builds a Monday-first March 2026 calendar", () => {
		const days = getCalendarMonthDays("2026-03");

		expect(formatCalendarMonthLabel("2026-03")).toBe("Marzec 2026");
		expect(days).toHaveLength(42);
		expect(days?.slice(0, 7).map((day) => day.dateKey)).toEqual([
			"2026-02-23",
			"2026-02-24",
			"2026-02-25",
			"2026-02-26",
			"2026-02-27",
			"2026-02-28",
			"2026-03-01",
		]);
		expect(days?.find((day) => day.dateKey === "2026-03-11")).toEqual({
			dateKey: "2026-03-11",
			day: 11,
			isCurrentMonth: true,
		});
	});

	it("shifts the calendar across month boundaries", () => {
		expect(shiftCalendarMonth("2026-03", -1)).toBe("2026-02");
		expect(shiftCalendarMonth("2026-12", 1)).toBe("2027-01");
		expect(getCalendarMonthDays("2026-13")).toBeNull();
	});

	it("selects a calendar day while preserving the existing hour", () => {
		const openedDate = createScheduleDateFromKey("2026-12-14", 18, 30);

		const mergedDate = setTrainingDateFromKey(
			"2026-12-18",
			openedDate,
		);

		expect(formatTrainingDateTime(mergedDate!)).toBe(
			"Piątek, 18 grudnia 2026 18:30",
		);
	});

	it("selects 11 March for confirmation without changing the hour", () => {
		const openedDate = createScheduleDateFromKey(
			"2026-03-01",
			17,
			0,
		);

		const selectedDate = setTrainingDateFromKey(
			"2026-03-11",
			openedDate,
		);

		expect(getEventDateKey(
			{ starts_at: selectedDate?.toISOString() },
			"training",
		)).toBe("2026-03-11");
		expect(formatTrainingDateTime(selectedDate!)).toBe(
			"Środa, 11 marca 2026 17:00",
		);
		expect(createTrainingDateTimePayload(selectedDate)).toEqual({
			starts_at: "2026-03-11T16:00:00.000Z",
			time: "Środa, 11 marca 2026 17:00",
		});
	});

	it.each([
		{
			dateKey: "2026-03-29",
			iso: "2026-03-29T15:30:00.000Z",
		},
		{
			dateKey: "2026-10-25",
			iso: "2026-10-25T16:30:00.000Z",
		},
	])(
		"keeps 17:30 in Warsaw across the DST transition on $dateKey",
		({ dateKey, iso }) => {
			const currentDate = createScheduleDateFromKey(
				"2026-01-15",
				17,
				30,
			);

			const mergedDate = setTrainingDateFromKey(
				dateKey,
				currentDate,
			);

			expect(mergedDate?.toISOString()).toBe(iso);
		},
	);

	it("uses 17:00 for a null state and rejects invalid calendar dates", () => {
		expect(
			formatTrainingDateTime(
				setTrainingDateFromKey(
					"2026-12-14",
					null,
				)!,
			),
		).toBe("Poniedziałek, 14 grudnia 2026 17:00");
		expect(setTrainingDateFromKey("2026-02-31", null)).toBeNull();
	});

	it("supports add, date selection, hour selection, rendering, and persistence", () => {
		let formTrainingDate = createScheduleDateFromKey(
			"2026-12-14",
			17,
			0,
		);

		formTrainingDate = setTrainingDateFromKey(
			"2026-12-18",
			formTrainingDate,
		);
		formTrainingDate = setScheduleTime(
			formTrainingDate,
			"18:30",
			"2026-12-18",
		);

		expect(formatTrainingDateTime(formTrainingDate!)).toBe(
			"Piątek, 18 grudnia 2026 18:30",
		);
		expect(createTrainingDateTimePayload(formTrainingDate)).toEqual({
			starts_at: "2026-12-18T17:30:00.000Z",
			time: "Piątek, 18 grudnia 2026 18:30",
		});
	});
});

describe("schedule date priority", () => {
	it("sorts events by starts_at and leaves unparsed legacy values last", () => {
		const events = [
			{ starts_at: "2026-12-16T18:00:00+01:00", time: "" },
			{ starts_at: null, time: "Poniedziałek 17:00" },
			{ starts_at: "2026-12-15T18:00:00+01:00", time: "" },
		];
		expect(
			events
				.sort((a, b) => compareScheduleDates(a, b, "training"))
				.map((event) => event.starts_at ?? event.time),
		).toEqual([
			"2026-12-15T18:00:00+01:00",
			"2026-12-16T18:00:00+01:00",
			"Poniedziałek 17:00",
		]);
	});

	it("uses match_date for match scheduling", () => {
		expect(
			getEventDateKey(
				{ match_date: "2026-12-20T18:00:00+01:00" },
				"match",
			),
		).toBe("2026-12-20");
	});

	it("prefers starts_at over the legacy value", () => {
		const date = parseScheduleDate(
			{
				starts_at: "2026-12-16T18:00:00+01:00",
				time: "15.12.2026 17:00",
			},
			"training",
		);
		expect(date?.toISOString()).toBe("2026-12-16T17:00:00.000Z");
		expect(
			getEventDateKey(
				{
					starts_at: "2026-12-16T18:00:00+01:00",
					time: "15.12.2026 17:00",
				},
				"training",
			),
		).toBe("2026-12-16");
	});

	it("falls back to legacy time when starts_at is absent", () => {
		expect(
			getEventDateKey(
				{ starts_at: null, time: "17/12/2026 18:30" },
				"training",
			),
		).toBe("2026-12-17");
	});
});
