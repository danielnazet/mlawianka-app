import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert } from "react-native";

import { findTeamIdByBirthYear, parseBirthYear } from "../constants/teams";
import {
	mapProfileChildRelation,
	profileChildSelect,
} from "../lib/profile";
import { supabase } from "../lib/supabase";
import {
	Profile,
	ProfileChild,
	ProfileChildRelation,
	ProfileTeam,
} from "../types/profile";

type UseProfileDetailsOptions = {
	profile: Profile | null;
	refreshProfile: () => Promise<void>;
};

const getErrorMessage = (error: unknown, fallback: string) => {
	if (
		typeof error === "object" &&
		error !== null &&
		"message" in error &&
		typeof error.message === "string" &&
		error.message
	) {
		return error.message;
	}

	return fallback;
};

export function useProfileDetails({
	profile,
	refreshProfile,
}: UseProfileDetailsOptions) {
	const [teamName, setTeamName] = useState("Brak przypisania");
	const [coachTeam, setCoachTeam] = useState<string | null>(null);
	const [childrenList, setChildrenList] = useState<ProfileChild[]>([]);
	const [teamsList, setTeamsList] = useState<ProfileTeam[]>([]);
	const [addChildModalVisible, setAddChildModalVisible] = useState(false);
	const [newChildFirstName, setNewChildFirstName] = useState("");
	const [newChildLastName, setNewChildLastName] = useState("");
	const [newChildBirthYear, setNewChildBirthYear] = useState("");
	const [addChildLoading, setAddChildLoading] = useState(false);
	const [loading, setLoading] = useState(true);
	const [refreshing, setRefreshing] = useState(false);
	const [loadError, setLoadError] = useState<string | null>(null);

	const validNewChildBirthYear = useMemo(
		() => parseBirthYear(newChildBirthYear, 3, 18),
		[newChildBirthYear],
	);

	const suggestedNewChildTeam = useMemo(() => {
		if (validNewChildBirthYear === null) {
			return null;
		}

		const teamId = findTeamIdByBirthYear(validNewChildBirthYear, teamsList);
		return teamsList.find((team) => team.id === teamId) ?? null;
	}, [teamsList, validNewChildBirthYear]);

	const loadProfileDetails = useCallback(
		async (showLoader = true) => {
			if (!profile) {
				if (showLoader) {
					setLoading(false);
				}
				setLoadError(null);
				return;
			}

			if (showLoader) {
				setLoading(true);
			}

			try {
				if (profile.role === "player" && profile.team_id) {
					const { data: team, error } = await supabase
						.from("teams")
						.select("name")
						.eq("id", profile.team_id)
						.single();

					if (error) {
						throw error;
					}

					setTeamName(team?.name ?? "Brak przypisania");
				}

				if (profile.role === "coach") {
					const { data: teams, error } = await supabase
						.from("teams")
						.select("name")
						.eq("coach_id", profile.id);

					if (error) {
						throw error;
					}

					setCoachTeam(
						teams && teams.length > 0
							? teams.map((team) => team.name).join(", ")
							: "Brak przypisanej drużyny",
					);
				}

				if (profile.role === "parent") {
					const { data: teamsData, error: teamsError } = await supabase
						.from("registration_teams")
						.select("id, name");

					if (teamsError) {
						throw teamsError;
					}

					const registrationTeams = (teamsData ?? []) as ProfileTeam[];
					setTeamsList(registrationTeams);

					const { data: rels, error: relErr } = await supabase
						.from("parent_children")
						.select("child_id")
						.eq("parent_id", profile.id);

					if (relErr) {
						throw relErr;
					}

					if (rels && rels.length > 0) {
						const childIds = rels.map((relation) => relation.child_id);
						const { data: kids, error: kidsError } = await supabase
							.from("profiles")
							.select(profileChildSelect)
							.in("id", childIds);

						if (kidsError) {
							throw kidsError;
						}

						setChildrenList(
							((kids ?? []) as ProfileChildRelation[]).map(
								mapProfileChildRelation,
							),
						);
					} else if (profile.child_first_name) {
						setChildrenList([
							{
								id: "single_child",
								first_name: profile.child_first_name,
								last_name: profile.child_last_name || "",
								age: profile.child_age,
								team: profile.team_id
									? {
											name:
												registrationTeams.find(
													(team) => team.id === profile.team_id,
												)?.name ?? "Grupę zweryfikuje administrator",
										}
									: null,
							},
						]);
					} else {
						setChildrenList([]);
					}
				}

				setLoadError(null);
			} catch (error) {
				console.error("Error loading profile details:", error);
				setLoadError("Nie udało się wczytać wszystkich danych profilu.");
			} finally {
				if (showLoader) {
					setLoading(false);
				}
			}
		},
		[profile],
	);

	useEffect(() => {
		const loadTimer = setTimeout(() => {
			void loadProfileDetails();
		}, 0);

		return () => clearTimeout(loadTimer);
	}, [loadProfileDetails]);

	const handleRefresh = async () => {
		setRefreshing(true);

		try {
			await refreshProfile();
			await loadProfileDetails(false);
		} catch (error) {
			console.error("Profile refresh error:", error);
			setLoadError("Nie udało się odświeżyć profilu.");
		} finally {
			setRefreshing(false);
		}
	};

	const handleAddChild = async () => {
		if (!profile) {
			return;
		}

		if (
			!newChildFirstName.trim() ||
			!newChildLastName.trim() ||
			validNewChildBirthYear === null
		) {
			Alert.alert(
				"Błąd",
				"Wypełnij imię, nazwisko oraz prawidłowy rok urodzenia dziecka",
			);
			return;
		}

		setAddChildLoading(true);
		try {
			const { error: childError } = await supabase.rpc("add_child_profile", {
				p_first_name: newChildFirstName.trim(),
				p_last_name: newChildLastName.trim(),
				p_birth_year: validNewChildBirthYear,
			});

			if (childError) {
				throw childError;
			}

			setAddChildModalVisible(false);
			setNewChildFirstName("");
			setNewChildLastName("");
			setNewChildBirthYear("");
			await loadProfileDetails(false);
			Alert.alert(
				"Sukces",
				"Dziecko zostało dodane. Grupę potwierdzi administrator.",
			);
		} catch (error) {
			console.error("Error adding child:", error);
			Alert.alert(
				"Błąd",
				getErrorMessage(error, "Nie udało się dodać dziecka"),
			);
		} finally {
			setAddChildLoading(false);
		}
	};

	return {
		teamName,
		coachTeam,
		childrenList,
		loading,
		refreshing,
		loadError,
		addChildModalVisible,
		newChildFirstName,
		newChildLastName,
		newChildBirthYear,
		suggestedNewChildTeam,
		addChildLoading,
		setAddChildModalVisible,
		setNewChildFirstName,
		setNewChildLastName,
		setNewChildBirthYear,
		handleRefresh,
		handleAddChild,
	};
}
