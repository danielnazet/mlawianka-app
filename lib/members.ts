import {
	AdminMember,
	AdminMemberRow,
	AdminParent,
	MemberGroupFilter,
	ParentChildRelationRow,
} from "../types/member";

export const adminMemberSelect =
	"id, first_name, last_name, email, birth_year, age, team_id, team:teams!profiles_team_id_fkey(id, name)";

export function mapAdminMemberRelations(
	players: AdminMemberRow[],
	relations: ParentChildRelationRow[],
	parents: AdminParent[],
): AdminMember[] {
	const parentsById = new Map(parents.map((parent) => [parent.id, parent]));

	return players.map((player) => ({
		...player,
		team: Array.isArray(player.team) ? (player.team[0] ?? null) : player.team,
		parents: relations
			.filter((relation) => relation.child_id === player.id)
			.map((relation) => parentsById.get(relation.parent_id))
			.filter((parent): parent is AdminParent => parent !== undefined)
			.sort((left, right) =>
				`${left.last_name} ${left.first_name}`.localeCompare(
					`${right.last_name} ${right.first_name}`,
					"pl",
				),
			),
	}));
}

function normalizeSearch(value: string): string {
	return value.trim().toLocaleLowerCase("pl");
}

export function filterAdminMembers(
	members: AdminMember[],
	search: string,
	group: MemberGroupFilter,
): AdminMember[] {
	const normalizedSearch = normalizeSearch(search);

	return members.filter((member) => {
		const groupMatches =
			group === "all" ||
			(group === "unassigned" && member.team_id === null) ||
			(typeof group === "number" && member.team_id === group);

		if (!groupMatches) {
			return false;
		}

		if (!normalizedSearch) {
			return true;
		}

		const searchableValues = [
			member.first_name,
			member.last_name,
			`${member.first_name} ${member.last_name}`,
			...member.parents.flatMap((parent) => [
				parent.first_name,
				parent.last_name,
				`${parent.first_name} ${parent.last_name}`,
				parent.email ?? "",
			]),
		];

		return searchableValues.some((value) =>
			normalizeSearch(value).includes(normalizedSearch),
		);
	});
}

export function getMemberAge(member: AdminMember): number | null {
	if (member.age !== null) {
		return member.age;
	}
	if (member.birth_year !== null) {
		return new Date().getFullYear() - member.birth_year;
	}
	return null;
}

export function getMemberInitials(member: Pick<AdminMember, "first_name" | "last_name">) {
	return `${member.first_name.trim()[0] ?? ""}${member.last_name.trim()[0] ?? ""}`.toUpperCase();
}
