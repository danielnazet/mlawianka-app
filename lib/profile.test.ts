/// <reference types="jest" />

import {
	getProfileInitials,
	mapProfileChildRelation,
	profileChildSelect,
	unwrapProfileTeam,
} from "./profile";

describe("profile helpers", () => {
	it("builds child initials without requiring a full name", () => {
		expect(getProfileInitials(" Anna ", "Nowak")).toBe("AN");
		expect(getProfileInitials("", "")).toBe("");
	});

	it("normalizes nullable and array team relations", () => {
		expect(unwrapProfileTeam([{ name: "U10" }])).toEqual({ name: "U10" });
		expect(unwrapProfileTeam([])).toBeNull();
		expect(unwrapProfileTeam(null)).toBeNull();
	});

	it("selects child teams through the explicit profile foreign key", () => {
		expect(profileChildSelect).toContain(
			"team:teams!profiles_team_id_fkey(name)",
		);
		expect(profileChildSelect).not.toContain("teams(name)");
	});

	it("maps child relations to the profile card shape", () => {
		expect(
			mapProfileChildRelation({
				id: "child-1",
				first_name: "Jan",
				last_name: "Nowak",
				team_id: 4,
				team: [{ name: "U12" }],
			}),
		).toEqual({
			id: "child-1",
			first_name: "Jan",
			last_name: "Nowak",
			team_id: 4,
			team: { name: "U12" },
		});
	});
});
