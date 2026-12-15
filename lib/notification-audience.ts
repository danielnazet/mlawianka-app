export type AudienceTarget = {
	is_public?: boolean | null;
	target_team_ids?: number[] | null;
	team_id?: number | null;
};

export function normalizeAudienceTeamIds(
	target: AudienceTarget,
): number[] {
	const ids = Array.isArray(target.target_team_ids)
		? [...target.target_team_ids]
		: [];
	if (target.team_id !== null && target.team_id !== undefined) {
		ids.push(target.team_id);
	}
	return [...new Set(ids.filter((id) => Number.isInteger(id)))];
}

export function isAudienceForTeams(
	target: AudienceTarget,
	reachableTeamIds: Iterable<number>,
	isAdmin = false,
): boolean {
	if (target.is_public === true || isAdmin) return true;
	const targetIds = normalizeAudienceTeamIds(target);
	if (targetIds.length === 0) return true;

	const reachable = new Set(reachableTeamIds);
	return targetIds.some((teamId) => reachable.has(teamId));
}
