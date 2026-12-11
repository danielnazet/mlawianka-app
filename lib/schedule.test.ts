/// <reference types="jest" />

import {
	compareScheduleDates,
	createScheduleDateFromKey,
	createTrainingDateTimePayload,
	formatTrainingDateTime,
	getEventDateKey,
	mergeTrainingDateWithTime,
	parseLegacyTrainingTime,
	parseScheduleDate,
	parseTrainingDateForForm,
	roundScheduleDateToHalfHour,
	setScheduleTime,
	TRAINING_DATE_PICKER_MODE,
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

	it("uses a date-only picker and merges its day with the existing hour", () => {
		expect(TRAINING_DATE_PICKER_MODE).toBe("date");
		const openedDate = createScheduleDateFromKey("2026-12-14", 18, 30);
		const selectedDate = new Date(2026, 11, 18, 12, 0);

		const mergedDate = mergeTrainingDateWithTime(
			selectedDate,
			openedDate,
			"2026-12-14",
		);

		expect(formatTrainingDateTime(mergedDate!)).toBe(
			"Piątek, 18 grudnia 2026 18:30",
		);
	});

	it.each([
		{
			day: new Date(2026, 2, 29, 12),
			dateKey: "2026-03-29",
			iso: "2026-03-29T15:30:00.000Z",
		},
		{
			day: new Date(2026, 9, 25, 12),
			dateKey: "2026-10-25",
			iso: "2026-10-25T16:30:00.000Z",
		},
	])(
		"keeps 17:30 in Warsaw across the DST transition on $dateKey",
		({ day, dateKey, iso }) => {
			const currentDate = createScheduleDateFromKey(
				dateKey,
				17,
				30,
			);

			const mergedDate = mergeTrainingDateWithTime(
				day,
				currentDate,
				dateKey,
			);

			expect(mergedDate?.toISOString()).toBe(iso);
		},
	);

	it("preserves the current date for invalid picker callbacks and supplies a null fallback", () => {
		const currentDate = createScheduleDateFromKey(
			"2026-12-14",
			18,
			30,
		);

		expect(
			mergeTrainingDateWithTime(
				null,
				currentDate,
				"2026-12-14",
			),
		).toBe(currentDate);
		expect(
			mergeTrainingDateWithTime(
				new Date("invalid"),
				currentDate,
				"2026-12-14",
			),
		).toBe(currentDate);
		expect(
			formatTrainingDateTime(
				mergeTrainingDateWithTime(
					null,
					null,
					"2026-12-14",
				)!,
			),
		).toBe("Poniedziałek, 14 grudnia 2026 17:00");
	});

	it("supports add, date selection, hour selection, rendering, and persistence", () => {
		let formTrainingDate = createScheduleDateFromKey(
			"2026-12-14",
			17,
			0,
		);

		formTrainingDate = mergeTrainingDateWithTime(
			new Date(2026, 11, 18, 12),
			formTrainingDate,
			"2026-12-14",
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
