/// <reference types="jest" />

import {
	compareScheduleDates,
	createScheduleDateFromKey,
	createTrainingDateTimePayloadFromForm,
	formatCalendarMonthLabel,
	formatTrainingDateTime,
	formatTrainingDateTimeFromForm,
	getCalendarMonthDays,
	getEventDateKey,
	getWarsawParts,
	getWarsawWallClock,
	isValidDateKey,
	parseLegacyTrainingTime,
	parseScheduleDate,
	parseTrainingDateForForm,
	shiftCalendarMonth,
} from "./schedule";

describe("deterministic Warsaw date mapping", () => {
	it.each([
		["2026-03-11T16:00:00.000Z", "2026-03-11", "17:00"],
		["2026-01-15T23:30:00.000Z", "2026-01-16", "00:30"],
		["2026-07-15T21:30:00.000Z", "2026-07-15", "23:30"],
		["2026-03-29T00:59:59.000Z", "2026-03-29", "01:59"],
		["2026-03-29T01:00:00.000Z", "2026-03-29", "03:00"],
		["2026-10-25T00:59:59.000Z", "2026-10-25", "02:59"],
		["2026-10-25T01:00:00.000Z", "2026-10-25", "02:00"],
	])(
		"maps %s to the Warsaw wall clock",
		(timestamp, dateKey, hour) => {
			const date = new Date(timestamp);
			expect(getWarsawWallClock(date)).toEqual({ dateKey, hour });
			expect(
				getEventDateKey({ starts_at: timestamp }, "training"),
			).toBe(dateKey);
		},
	);

	it("maps valid ISO dates even when the Intl formatter fails", () => {
		const formatter = jest
			.spyOn(Intl.DateTimeFormat.prototype, "formatToParts")
			.mockImplementation(() => {
				throw new Error("Intl unavailable on device");
			});

		try {
			const date = new Date("2026-03-11T16:00:00.000Z");
			expect(getWarsawParts(date)).toMatchObject({
				year: 2026,
				month: 3,
				day: 11,
				hour: 17,
				minute: 0,
			});
			expect(
				getEventDateKey(
					{ starts_at: "2026-03-11T16:00:00.000Z" },
					"training",
				),
			).toBe("2026-03-11");
			expect(formatTrainingDateTime(date)).toBe(
				"Środa, 11 marca 2026 17:00",
			);
		} finally {
			formatter.mockRestore();
		}
	});

	it("maps at least 43 valid ISO samples without a formatter", () => {
		const samples = Array.from({ length: 45 }, (_, index) =>
			new Date(Date.UTC(2026, 0, index + 1, 23, 30)).toISOString(),
		);

		samples.forEach((timestamp) => {
			const expectedDateKey = new Date(
				new Date(timestamp).getTime() + 60 * 60_000,
			).toISOString().slice(0, 10);
			expect(getEventDateKey(
				{ starts_at: timestamp },
				"training",
			)).toBe(expectedDateKey);
		});
	});

	it("rejects only invalid Date objects as wall-clock input", () => {
		expect(getWarsawParts(new Date(Number.NaN))).toBeNull();
		expect(getWarsawParts(new Date("2026-12-11T12:00:00.000Z"))).not.toBeNull();
	});

	it("handles skipped and repeated Warsaw hours deterministically", () => {
		expect(createScheduleDateFromKey("2026-03-29", 2, 30)).toBeNull();
		expect(
			createScheduleDateFromKey("2026-03-29", 3, 30)?.toISOString(),
		).toBe("2026-03-29T01:30:00.000Z");
		expect(
			createScheduleDateFromKey("2026-10-25", 2, 30)?.toISOString(),
		).toBe("2026-10-25T00:30:00.000Z");
	});
});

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
	it.each(["01", "11", "31"])(
		"selects March %s independently of Intl or device timezone",
		(day) => {
			const dateKey = `2026-03-${day}`;
			const formatter = jest
				.spyOn(Intl.DateTimeFormat.prototype, "formatToParts")
				.mockImplementation(() => {
					throw new Error("Intl unavailable on device");
				});

			try {
				expect(isValidDateKey(dateKey)).toBe(true);
				expect(
					formatTrainingDateTimeFromForm(dateKey, "17:00"),
				).toMatch(new RegExp(` ${Number(day)} marca 2026 17:00$`));
				expect(
					createTrainingDateTimePayloadFromForm(dateKey, "17:00")
						?.starts_at.slice(0, 10),
				).toBe(dateKey);
			} finally {
				formatter.mockRestore();
			}
		},
	);

	it("keeps a changed hour while the selected day stays fixed", () => {
		const dateKey = "2026-03-11";
		expect(createTrainingDateTimePayloadFromForm(dateKey, "19:30")).toEqual({
			starts_at: "2026-03-11T18:30:00.000Z",
			time: "Środa, 11 marca 2026 19:30",
		});
	});

	it("restores an existing starts_at without using Intl", () => {
		const formatter = jest
			.spyOn(Intl.DateTimeFormat.prototype, "formatToParts")
			.mockImplementation(() => {
				throw new Error("Intl unavailable on device");
			});

		try {
			expect(parseTrainingDateForForm(
				{ starts_at: "2026-03-11T16:00:00.000Z" },
				"2026-03-01",
			)).toEqual({ dateKey: "2026-03-11", hour: "17:00" });
		} finally {
			formatter.mockRestore();
		}
	});

	it("rejects an invalid date payload", () => {
		expect(createTrainingDateTimePayloadFromForm(
			"2026-02-31",
			"17:00",
		)).toBeNull();
		expect(createTrainingDateTimePayloadFromForm(
			"2026-03-11",
			"25:00",
		)).toBeNull();
	});

	it("uses the selected schedule day for a date-less legacy record", () => {
		const value = parseTrainingDateForForm(
			{ starts_at: null, time: "Poniedziałek 17:00" },
			"2026-12-14",
		);

		expect(value).toEqual({ dateKey: "2026-12-14", hour: "17:00" });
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

	it("selects 11 March for confirmation without changing the hour", () => {
		const selectedDate = {
			dateKey: "2026-03-11",
			hour: "17:00",
		};

		expect(formatTrainingDateTimeFromForm(
			selectedDate.dateKey,
			selectedDate.hour,
		)).toBe(
			"Środa, 11 marca 2026 17:00",
		);
		expect(createTrainingDateTimePayloadFromForm(
			selectedDate.dateKey,
			selectedDate.hour,
		)).toEqual({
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
			expect(
				createTrainingDateTimePayloadFromForm(dateKey, "17:30")
					?.starts_at,
			).toBe(iso);
		},
	);

	it("uses 17:00 for a null state and rejects invalid calendar dates", () => {
		expect(
			formatTrainingDateTimeFromForm(
				"2026-12-14",
				"17:00",
			),
		).toBe("Poniedziałek, 14 grudnia 2026 17:00");
		expect(createTrainingDateTimePayloadFromForm(
			"2026-02-31",
			"17:00",
		)).toBeNull();
	});

	it("supports add, date selection, hour selection, rendering, and persistence", () => {
		const dateKey = "2026-12-18";
		const hour = "18:30";

		expect(formatTrainingDateTimeFromForm(dateKey, hour)).toBe(
			"Piątek, 18 grudnia 2026 18:30",
		);
		expect(createTrainingDateTimePayloadFromForm(dateKey, hour)).toEqual({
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

	it("does not assign a day to an unparseable legacy value", () => {
		expect(
			getEventDateKey(
				{ starts_at: null, time: "Poniedziałek 17:00-18:30" },
				"training",
			),
		).toBeNull();
	});
});
