export interface NotificationProfile {
	id: string;
	role: string | null;
	team_id: number | null;
	push_token: string | null;
	push_notifications_enabled: boolean;
}

export interface ParentChildRelation {
	parent_id: string;
	child_id: string;
}

export interface NotificationTeam {
	id: number;
	coach_id: string | null;
}

export interface NotificationRecipient {
	userId: string;
	pushToken: string;
}

export function isExpoPushToken(value: unknown): value is string {
	return (
		typeof value === "string" &&
		/^(?:ExpoPushToken|ExponentPushToken)\[[A-Za-z0-9_-]+\]$/.test(
			value.trim(),
		)
	);
}

export function normalizeTargetTeamIds(
	targetTeamIds: unknown,
): number[] | null {
	if (targetTeamIds === null || targetTeamIds === undefined) {
		return null;
	}
	if (!Array.isArray(targetTeamIds)) {
		throw new TypeError("targetTeamIds must be an array of team IDs");
	}
	const ids = [...new Set(targetTeamIds.map((value) => Number(value)))];
	if (ids.some((id) => !Number.isInteger(id) || id <= 0)) {
		throw new TypeError("targetTeamIds contains an invalid team ID");
	}
	return ids.length > 0 ? ids : null;
}

export function resolveNotificationRecipients(
	profiles: NotificationProfile[],
	relations: ParentChildRelation[],
	teams: NotificationTeam[],
	targetTeamIds: number[] | null,
	senderId: string,
): NotificationRecipient[] {
	const targetIds = new Set(targetTeamIds ?? []);
	const isGlobal = targetIds.size === 0;
	const childrenByParent = new Map<string, Set<string>>();
	const profileById = new Map(profiles.map((profile) => [profile.id, profile]));

	for (const relation of relations) {
		const children = childrenByParent.get(relation.parent_id) ?? new Set();
		children.add(relation.child_id);
		childrenByParent.set(relation.parent_id, children);
	}

	const managedCoachesByTeam = new Map<number, Set<string>>();
	for (const team of teams) {
		if (!team.coach_id) continue;
		const coaches = managedCoachesByTeam.get(team.id) ?? new Set();
		coaches.add(team.coach_id);
		managedCoachesByTeam.set(team.id, coaches);
	}

	const recipients = profiles
		.filter((profile) => {
			if (
				profile.id === senderId ||
				profile.push_notifications_enabled !== true ||
				!isExpoPushToken(profile.push_token)
			) {
				return false;
			}
			if (isGlobal) return true;

			if (
				profile.role === "player" &&
				profile.team_id !== null &&
				targetIds.has(profile.team_id)
			) {
				return true;
			}

			if (profile.role === "parent") {
				const childIds = childrenByParent.get(profile.id) ?? new Set();
				return [...childIds].some((childId) => {
					const child = profileById.get(childId);
					return (
						child?.role === "player" &&
						child.team_id !== null &&
						targetIds.has(child.team_id)
					);
				});
			}

			if (profile.role === "coach") {
				return [...targetIds].some((teamId) =>
					managedCoachesByTeam.get(teamId)?.has(profile.id)
				);
			}

			return false;
		})
		.sort((first, second) => first.id.localeCompare(second.id));

	const seenUsers = new Set<string>();
	const senderToken = profiles.find((profile) => profile.id === senderId)
		?.push_token;
	const seenTokens = new Set<string>(
		isExpoPushToken(senderToken) ? [senderToken.trim()] : [],
	);
	const result: NotificationRecipient[] = [];

	for (const profile of recipients) {
		const pushToken = profile.push_token?.trim();
		if (
			!pushToken ||
			seenUsers.has(profile.id) ||
			seenTokens.has(pushToken)
		) {
			continue;
		}
		seenUsers.add(profile.id);
		seenTokens.add(pushToken);
		result.push({ userId: profile.id, pushToken });
	}

	return result;
}
