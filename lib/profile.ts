import { ProfileChild, ProfileChildRelation } from "../types/profile";

export const profileChildSelect =
	"id, first_name, last_name, birth_year, age, team_id, team:teams!profiles_team_id_fkey(name)";

export function unwrapProfileTeam(
	team: ProfileChildRelation["team"],
): ProfileChild["team"] {
	return Array.isArray(team) ? (team[0] ?? null) : (team ?? null);
}

export function mapProfileChildRelation(
	child: ProfileChildRelation,
): ProfileChild {
	return {
		...child,
		team: unwrapProfileTeam(child.team),
	};
}

export function getProfileInitials(firstName: string, lastName: string): string {
	return `${firstName.trim()[0] ?? ""}${lastName.trim()[0] ?? ""}`.toUpperCase();
}
