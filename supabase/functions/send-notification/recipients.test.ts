import {
	normalizeTargetTeamIds,
	resolveNotificationRecipients,
	type NotificationProfile,
} from "./recipients";

const profiles: NotificationProfile[] = [
	{
		id: "admin",
		role: "admin",
		team_id: null,
		push_token: "ExpoPushToken[admin]",
		push_notifications_enabled: true,
	},
	{
		id: "sender",
		role: "coach",
		team_id: 1,
		push_token: "ExpoPushToken[sender]",
		push_notifications_enabled: true,
	},
	{
		id: "player-1",
		role: "player",
		team_id: 1,
		push_token: "ExponentPushToken[player-1]",
		push_notifications_enabled: true,
	},
	{
		id: "player-2",
		role: "player",
		team_id: 2,
		push_token: "ExpoPushToken[player-2]",
		push_notifications_enabled: true,
	},
	{
		id: "parent-1",
		role: "parent",
		team_id: 2,
		push_token: "ExpoPushToken[parent-1]",
		push_notifications_enabled: true,
	},
	{
		id: "disabled-parent",
		role: "parent",
		team_id: null,
		push_token: "ExpoPushToken[disabled-parent]",
		push_notifications_enabled: false,
	},
	{
		id: "other-coach",
		role: "coach",
		team_id: 2,
		push_token: "ExpoPushToken[other-coach]",
		push_notifications_enabled: true,
	},
	{
		id: "invalid-token",
		role: "player",
		team_id: 1,
		push_token: "not-an-expo-token",
		push_notifications_enabled: true,
	},
	{
		id: "duplicate-device",
		role: "player",
		team_id: 1,
		push_token: "ExponentPushToken[player-1]",
		push_notifications_enabled: true,
	},
];

const relations = [
	{ parent_id: "parent-1", child_id: "player-1" },
	{ parent_id: "parent-1", child_id: "player-2" },
	{ parent_id: "disabled-parent", child_id: "player-1" },
];
const teams = [
	{ id: 1, coach_id: "sender" },
	{ id: 2, coach_id: "other-coach" },
];

describe("notification recipients", () => {
	it("sends global notifications to every enabled valid device except the sender", () => {
		expect(
			resolveNotificationRecipients(profiles, relations, teams, null, "admin")
				.map((recipient) => recipient.userId),
		).toEqual([
			"duplicate-device",
			"other-coach",
			"parent-1",
			"player-2",
			"sender",
		]);
	});

	it("targets players, linked parents, and the assigned coach only", () => {
		expect(
			resolveNotificationRecipients(profiles, relations, teams, [1], "sender")
				.map((recipient) => recipient.userId),
		).toEqual(["duplicate-device", "parent-1"]);
	});

	it("does not copy admins, unrelated players, or disabled profiles to teams", () => {
		const ids = resolveNotificationRecipients(
			profiles,
			relations,
			teams,
			[2],
			"admin",
		).map((recipient) => recipient.userId);
		expect(ids).toEqual(["other-coach", "parent-1", "player-2"]);
		expect(ids).not.toContain("admin");
		expect(ids).not.toContain("disabled-parent");
	});

	it("normalizes empty global audiences and rejects malformed IDs", () => {
		expect(normalizeTargetTeamIds([])).toBeNull();
		expect(normalizeTargetTeamIds([1, 1, "2"])).toEqual([1, 2]);
		expect(() => normalizeTargetTeamIds([0])).toThrow();
		expect(() => normalizeTargetTeamIds("1")).toThrow();
	});

	it("excludes the sender token even when another profile reuses it", () => {
		const sharedTokenProfiles = [
			...profiles.map((profile) =>
				profile.id === "duplicate-device"
					? { ...profile, push_token: "ExpoPushToken[sender]" }
					: profile,
			),
		];
		const ids = resolveNotificationRecipients(
			sharedTokenProfiles,
			relations,
			teams,
			[1],
			"sender",
		).map((recipient) => recipient.userId);

		expect(ids).not.toContain("duplicate-device");
	});
});
