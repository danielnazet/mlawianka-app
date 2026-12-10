/// <reference types="jest" />

import {
	findTeamIdByAge,
	findTeamIdByBirthYear,
	getTeamShortName,
	isActiveAcademyTeam,
	parseBirthYear,
} from "./teams";

const teams = [
	{ id: 1, name: "Główny Zespół (Seniorzy)" },
	{ id: 2, name: "Juniorzy U-8" },
	{ id: 3, name: "Akademia U10" },
	{ id: 4, name: "Juniorzy U 12" },
	{ id: 5, name: "Juniorzy U-14" },
];

describe("child group matching", () => {
	it.each([
		[3, 2],
		[8, 2],
		[9, 3],
		[10, 3],
		[11, 4],
		[12, 4],
		[13, 5],
		[15, 5],
	])("matches age %i to team %i", (age, expectedId) => {
		expect(findTeamIdByAge(age, teams)).toBe(expectedId);
	});

	it("does not assign older children or adults to senior or GKS teams", () => {
		expect(findTeamIdByAge(16, teams)).toBeNull();
		expect(findTeamIdByAge(35, teams)).toBeNull();
	});

	it("returns null for missing or ambiguous U teams", () => {
		expect(findTeamIdByAge(10, teams.slice(0, 2))).toBeNull();
		expect(
			findTeamIdByAge(10, [...teams, { id: 6, name: "Druga U-10" }]),
		).toBeNull();
	});

	it("does not use the first team as a fallback", () => {
		expect(findTeamIdByAge(11, [{ id: 1, name: "GKS" }])).toBeNull();
	});

	it("derives an age group from birth year", () => {
		expect(findTeamIdByBirthYear(2015, teams, 2026)).toBe(4);
	});
});

describe("birth year validation", () => {
	it("accepts only a four-digit year in the requested age range", () => {
		expect(parseBirthYear("2018", 3, 18, 2026)).toBe(2018);
		expect(parseBirthYear("10", 3, 18, 2026)).toBeNull();
		expect(parseBirthYear("2030", 3, 18, 2026)).toBeNull();
		expect(parseBirthYear("2000", 3, 18, 2026)).toBeNull();
	});
});

describe("academy teams", () => {
	it.each([
		"Główny Zespół (Seniorzy)",
		"Seniorzy",
		"Pierwszy zespół",
		"I zespół",
	])("excludes legacy senior team %s", (name) => {
		expect(isActiveAcademyTeam({ name, is_active: true })).toBe(false);
	});

	it("requires active academy teams and keeps other youth teams", () => {
		expect(isActiveAcademyTeam({ name: "Juniorzy U-10", is_active: true })).toBe(true);
		expect(isActiveAcademyTeam({ name: "Grupa bramkarska", is_active: true })).toBe(true);
		expect(isActiveAcademyTeam({ name: "Juniorzy U-12", is_active: false })).toBe(false);
	});

	it("creates concise labels for parent filters", () => {
		expect(getTeamShortName({ name: "Juniorzy U 10 - niebiescy" })).toBe("U-10");
		expect(getTeamShortName({ name: "Grupa bramkarska" })).toBe("Grupa bramkarska");
	});
});
