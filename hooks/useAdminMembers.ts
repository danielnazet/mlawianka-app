import { useCallback, useEffect, useState } from "react";

import {
	adminMemberSelect,
	mapAdminMemberRelations,
} from "../lib/members";
import { supabase } from "../lib/supabase";
import {
	AdminMember,
	AdminMemberRow,
	AdminParent,
	AdminTeam,
	ParentChildRelationRow,
} from "../types/member";

export function useAdminMembers(enabled: boolean) {
	const [members, setMembers] = useState<AdminMember[]>([]);
	const [teams, setTeams] = useState<AdminTeam[]>([]);
	const [parents, setParents] = useState<AdminParent[]>([]);
	const [loading, setLoading] = useState(enabled);
	const [refreshing, setRefreshing] = useState(false);
	const [actionLoading, setActionLoading] = useState(false);
	const [loadError, setLoadError] = useState<string | null>(null);

	const loadMembers = useCallback(async () => {
		if (!enabled) {
			return;
		}

		const [
			{ data: playerData, error: playerError },
			{ data: teamData, error: teamError },
			{ data: relationData, error: relationError },
			{ data: parentData, error: parentError },
		] = await Promise.all([
			supabase
				.from("profiles")
				.select(adminMemberSelect)
				.eq("role", "player")
				.order("last_name", { ascending: true }),
			supabase
				.from("teams")
				.select("id, name")
				.eq("is_active", true)
				.order("id", { ascending: true }),
			supabase.from("parent_children").select("parent_id, child_id"),
			supabase
				.from("profiles")
				.select("id, first_name, last_name, email")
				.eq("role", "parent")
				.order("last_name", { ascending: true }),
		]);

		if (playerError) throw playerError;
		if (teamError) throw teamError;
		if (relationError) throw relationError;
		if (parentError) throw parentError;

		const parentProfiles = (parentData ?? []) as AdminParent[];
		setMembers(
			mapAdminMemberRelations(
				(playerData ?? []) as AdminMemberRow[],
				(relationData ?? []) as ParentChildRelationRow[],
				parentProfiles,
			),
		);
		setTeams((teamData ?? []) as AdminTeam[]);
		setParents(parentProfiles);
		setLoadError(null);
	}, [enabled]);

	useEffect(() => {
		let active = true;
		const loadTimer = setTimeout(() => {
			setLoading(true);
			void loadMembers()
				.catch((error) => {
					console.error("Error loading members:", error);
					if (active) {
						setLoadError("Nie udało się pobrać listy zawodników.");
					}
				})
				.finally(() => {
					if (active) setLoading(false);
				});
		}, 0);

		return () => {
			active = false;
			clearTimeout(loadTimer);
		};
	}, [loadMembers]);

	const refresh = useCallback(async () => {
		setRefreshing(true);
		try {
			await loadMembers();
		} catch (error) {
			console.error("Error refreshing members:", error);
			setLoadError("Nie udało się odświeżyć listy zawodników.");
		} finally {
			setRefreshing(false);
		}
	}, [loadMembers]);

	const changeTeam = async (playerId: string, teamId: number | null) => {
		setActionLoading(true);
		try {
			const { error } = await supabase.rpc("set_profile_team_as_admin", {
				p_profile_id: playerId,
				p_team_id: teamId,
			});
			if (error) throw error;
			await loadMembers();
		} finally {
			setActionLoading(false);
		}
	};

	const addParent = async (playerId: string, parentId: string) => {
		setActionLoading(true);
		try {
			const { error } = await supabase.rpc(
				"add_parent_child_relation_as_admin",
				{
					p_parent_id: parentId,
					p_child_id: playerId,
				},
			);
			if (error) throw error;
			await loadMembers();
		} finally {
			setActionLoading(false);
		}
	};

	const removeParent = async (playerId: string, parentId: string) => {
		setActionLoading(true);
		try {
			const { error } = await supabase.rpc(
				"remove_parent_child_relation_as_admin",
				{
					p_parent_id: parentId,
					p_child_id: playerId,
				},
			);
			if (error) throw error;
			await loadMembers();
		} finally {
			setActionLoading(false);
		}
	};

	return {
		members,
		teams,
		parents,
		loading,
		refreshing,
		actionLoading,
		loadError,
		refresh,
		changeTeam,
		addParent,
		removeParent,
	};
}
