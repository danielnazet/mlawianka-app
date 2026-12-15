/// <reference types="jest" />

import {
	filterAdminMembers,
	mapAdminMemberRelations,
} from "./members";
import {
	AdminMemberRow,
	AdminParent,
	ParentChildRelationRow,
} from "../types/member";

const playerRows: AdminMemberRow[] = [
	{
		id: "player-1",
		first_name: "Jan",
		last_name: "Kowalski",
		email: null,
		birth_year: 2015,
		age: 11,
		team_id: 2,
		team: [{ id: 2, name: "U12" }],
	},
	{
		id: "player-2",
		first_name: "Ola",
		last_name: "Nowak",
		email: null,
		birth_year: 2018,
		age: 8,
		team_id: null,
		team: null,
	},
];

const parents: AdminParent[] = [
	{
		id: "parent-1",
		first_name: "Anna",
		last_name: "Kowalska",
		email: "anna@example.test",
	},
	{
		id: "parent-2",
		first_name: "Piotr",
		last_name: "Nowak",
		email: "piotr@example.test",
	},
];

const relations: ParentChildRelationRow[] = [
	{ parent_id: "parent-2", child_id: "player-2" },
	{ parent_id: "parent-1", child_id: "player-1" },
	{ parent_id: "parent-missing", child_id: "player-1" },
];

describe("admin member helpers", () => {
	it("maps direct parent-child relations and unwraps team arrays", () => {
		const members = mapAdminMemberRelations(playerRows, relations, parents);

		expect(members[0].team).toEqual({ id: 2, name: "U12" });
		expect(members[0].parents).toEqual([parents[0]]);
		expect(members[1].parents).toEqual([parents[1]]);
	});

	it("searches child and parent fields case-insensitively with trimmed input", () => {
		const members = mapAdminMemberRelations(playerRows, relations, parents);

		expect(filterAdminMembers(members, "  jAn  ", "all")).toHaveLength(1);
		expect(filterAdminMembers(members, "jan kowalski", "all")[0].id).toBe(
			"player-1",
		);
		expect(filterAdminMembers(members, "KOWALSKA", "all")[0].id).toBe("player-1");
		expect(filterAdminMembers(members, "Anna Kowalska", "all")[0].id).toBe(
			"player-1",
		);
		expect(filterAdminMembers(members, "PIOTR@EXAMPLE.TEST", "all")[0].id).toBe(
			"player-2",
		);
	});

	it("filters assigned and unassigned players by group", () => {
		const members = mapAdminMemberRelations(playerRows, relations, parents);

		expect(filterAdminMembers(members, "", 2).map((member) => member.id)).toEqual([
			"player-1",
		]);
		expect(
			filterAdminMembers(members, "", "unassigned").map((member) => member.id),
		).toEqual(["player-2"]);
		expect(filterAdminMembers(members, "", "all")).toHaveLength(2);
	});
});
