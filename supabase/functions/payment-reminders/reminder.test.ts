import {
	aggregatePaymentRecipients,
	formatReminderBody,
	getWarsawSchedule,
	isExpoPushToken,
} from "./reminder";

describe("payment reminder helpers", () => {
	it("uses the Warsaw calendar and clock across daylight saving offsets", () => {
		expect(getWarsawSchedule(new Date("2026-01-10T08:00:00Z"))).toMatchObject({
			day: 10,
			hour: 9,
			periodMonth: "2026-01-01",
		});
		expect(getWarsawSchedule(new Date("2026-07-10T07:00:00Z"))).toMatchObject({
			day: 10,
			hour: 9,
			periodMonth: "2026-07-01",
		});
	});

	it("aggregates only outstanding player fees for linked parents", () => {
		const recipients = aggregatePaymentRecipients(
			[
				{
					player_id: "child-1",
					period_month: "2026-12-01",
					expected_cents: 10000,
					paid_cents: 2500,
					due_date: "2026-12-10",
				},
				{
					player_id: "child-2",
					period_month: "2026-12-01",
					expected_cents: 10000,
					paid_cents: 0,
					due_date: "2026-12-10",
				},
				{
					player_id: "child-paid",
					period_month: "2026-12-01",
					expected_cents: 10000,
					paid_cents: 10000,
					due_date: "2026-12-10",
				},
			],
			[
				{ parent_id: "parent-1", child_id: "child-1" },
				{ parent_id: "parent-1", child_id: "child-2" },
				{ parent_id: "parent-1", child_id: "child-paid" },
				{ parent_id: "parent-2", child_id: "child-1" },
				{ parent_id: "coach", child_id: "child-2" },
			],
			[
				{
					id: "parent-1",
					role: "parent",
					push_token: "ExponentPushToken[token-parent-1]",
					push_notifications_enabled: true,
				},
				{
					id: "parent-2",
					role: "parent",
					push_token: null,
					push_notifications_enabled: true,
				},
				{
					id: "coach",
					role: "coach",
					push_token: "ExpoPushToken[coach-token]",
					push_notifications_enabled: true,
				},
			],
		);

		expect(recipients).toEqual([
			{
				parentId: "parent-1",
				pushToken: "ExponentPushToken[token-parent-1]",
				unpaidChildrenCount: 2,
				outstandingCents: 17500,
				dueDates: ["2026-12-10"],
			},
		]);
	});

	it("deduplicates a token across parent profiles deterministically", () => {
		const recipients = aggregatePaymentRecipients(
			[
				{
					player_id: "child-1",
					period_month: "2026-12-01",
					expected_cents: 10000,
					paid_cents: 0,
					due_date: "2026-12-10",
				},
				{
					player_id: "child-2",
					period_month: "2026-12-01",
					expected_cents: 10000,
					paid_cents: 0,
					due_date: "2026-12-10",
				},
			],
			[
				{ parent_id: "parent-a", child_id: "child-1" },
				{ parent_id: "parent-b", child_id: "child-2" },
			],
			[
				{
					id: "parent-b",
					role: "parent",
					push_token: "ExpoPushToken[shared]",
					push_notifications_enabled: true,
				},
				{
					id: "parent-a",
					role: "parent",
					push_token: "ExpoPushToken[shared]",
					push_notifications_enabled: true,
				},
			],
		);

		expect(recipients.map((recipient) => recipient.parentId)).toEqual([
			"parent-a",
		]);
		expect(isExpoPushToken("not-an-expo-token")).toBe(false);
		expect(isExpoPushToken("ExpoPushToken[valid_token-1]")).toBe(true);
	});

	it("does not send payment reminders when a parent disabled pushes", () => {
		const recipients = aggregatePaymentRecipients(
			[
				{
					player_id: "child-1",
					period_month: "2026-12-01",
					expected_cents: 10000,
					paid_cents: 0,
					due_date: "2026-12-10",
				},
			],
			[{ parent_id: "parent-1", child_id: "child-1" }],
			[
				{
					id: "parent-1",
					role: "parent",
					push_token: "ExpoPushToken[parent-disabled]",
					push_notifications_enabled: false,
				},
			],
		);

		expect(recipients).toEqual([]);
	});

	it("builds neutral content without child identifiers", () => {
		const body = formatReminderBody(
			{
				unpaidChildrenCount: 1,
				outstandingCents: 7500,
				dueDates: ["2026-12-10"],
			},
			"grudzień 2026",
		);

		expect(body).toBe(
			"Masz 1 nieopłaconą lub częściowo opłaconą składkę za grudzień 2026. Pozostało do zapłaty 75,00 zł. Termin płatności: 10.12.2026. Otwórz Płatności.",
		);
		expect(body).not.toMatch(/child|Jan|Kowalski/);
	});
});
