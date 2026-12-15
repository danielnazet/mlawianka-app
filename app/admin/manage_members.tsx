import React, { useEffect, useMemo, useState } from "react";
import {
	ActivityIndicator,
	Alert,
	RefreshControl,
	ScrollView,
	StyleSheet,
	View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Button, IconButton, Text, Title } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { MemberCard } from "../../components/admin/MemberCard";
import { MemberFilters } from "../../components/admin/MemberFilters";
import { MemberParentsDialog } from "../../components/admin/MemberParentsDialog";
import { MemberTeamDialog } from "../../components/admin/MemberTeamDialog";
import { useAuth } from "../../contexts/AuthContext";
import { COLORS } from "../../css/colors";
import { FONTS } from "../../css/fonts";
import { useAdminMembers } from "../../hooks/useAdminMembers";
import { filterAdminMembers } from "../../lib/members";
import { AdminMember, MemberGroupFilter } from "../../types/member";

function getErrorMessage(error: unknown): string {
	return typeof error === "object" &&
		error !== null &&
		"message" in error &&
		typeof error.message === "string"
		? error.message
		: "Spróbuj ponownie.";
}

export default function ManageMembersScreen() {
	const { profile } = useAuth();
	const insets = useSafeAreaInsets();
	const isAdmin = profile?.role === "admin";
	const {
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
	} = useAdminMembers(isAdmin);
	const [search, setSearch] = useState("");
	const [group, setGroup] = useState<MemberGroupFilter>("all");
	const [teamMemberId, setTeamMemberId] = useState<string | null>(null);
	const [parentsMemberId, setParentsMemberId] = useState<string | null>(null);
	const filteredMembers = useMemo(
		() => filterAdminMembers(members, search, group),
		[members, search, group],
	);
	const teamMember = members.find((member) => member.id === teamMemberId) ?? null;
	const parentsMember =
		members.find((member) => member.id === parentsMemberId) ?? null;

	useEffect(() => {
		if (profile && !isAdmin) {
			router.replace("/profile");
		}
	}, [isAdmin, profile]);

	const handleTeamSave = async (member: AdminMember, teamId: number | null) => {
		try {
			await changeTeam(member.id, teamId);
			setTeamMemberId(null);
		} catch (error) {
			Alert.alert("Nie zmieniono grupy", getErrorMessage(error));
		}
	};

	const handleAddParent = async (member: AdminMember, parentId: string) => {
		try {
			await addParent(member.id, parentId);
		} catch (error) {
			Alert.alert("Nie dodano rodzica", getErrorMessage(error));
		}
	};

	const handleRemoveParent = async (member: AdminMember, parentId: string) => {
		try {
			await removeParent(member.id, parentId);
		} catch (error) {
			Alert.alert("Nie usunięto powiązania", getErrorMessage(error));
		}
	};

	return (
		<View style={styles.container}>
			<LinearGradient
				colors={[COLORS.primaryDark, COLORS.primary]}
				style={[styles.header, { paddingTop: insets.top + 8 }]}
			>
				<IconButton
					icon="arrow-left"
					iconColor={COLORS.white}
					accessibilityLabel="Wróć"
					onPress={() =>
						router.canGoBack() ? router.back() : router.replace("/profile")
					}
				/>
				<View style={styles.headerText}>
					<Title style={styles.headerTitle}>Zarządzanie członkami</Title>
					<Text style={styles.headerSubtitle}>Zawodnicy, grupy i rodziny</Text>
				</View>
			</LinearGradient>

			{loading ? (
				<View style={styles.loader}>
					<ActivityIndicator size="large" color={COLORS.primary} />
				</View>
			) : (
				<>
					<MemberFilters
						search={search}
						group={group}
						teams={teams}
						visibleCount={filteredMembers.length}
						totalCount={members.length}
						onSearchChange={setSearch}
						onGroupChange={setGroup}
					/>
					<ScrollView
						contentContainerStyle={styles.content}
						showsVerticalScrollIndicator={false}
						refreshControl={
							<RefreshControl
								refreshing={refreshing}
								onRefresh={() => void refresh()}
								tintColor={COLORS.primary}
							/>
						}
					>
						{loadError && (
							<View accessibilityLiveRegion="polite" style={styles.errorCard}>
								<MaterialCommunityIcons
									name="alert-circle-outline"
									size={34}
									color={COLORS.error}
								/>
								<Text style={styles.errorText}>{loadError}</Text>
								<Button mode="outlined" onPress={() => void refresh()}>
									Spróbuj ponownie
								</Button>
							</View>
						)}

						{!loadError && filteredMembers.length === 0 ? (
							<View style={styles.empty}>
								<MaterialCommunityIcons
									name="account-search-outline"
									size={48}
									color={COLORS.textLight}
								/>
								<Text style={styles.emptyTitle}>Brak wyników</Text>
								<Text style={styles.emptyText}>
									Zmień wyszukiwanie lub wybrany filtr grupy.
								</Text>
							</View>
						) : (
							filteredMembers.map((member) => (
								<MemberCard
									key={member.id}
									member={member}
									onChangeTeam={(selected) => setTeamMemberId(selected.id)}
									onPayments={(selected) =>
										router.push({
											pathname: "/admin/manage_payments",
											params: { playerId: selected.id },
										})
									}
									onEditParents={(selected) =>
										setParentsMemberId(selected.id)
									}
								/>
							))
						)}
					</ScrollView>
				</>
			)}

			{teamMember && (
				<MemberTeamDialog
					key={teamMember.id}
					member={teamMember}
					teams={teams}
					loading={actionLoading}
					onDismiss={() => setTeamMemberId(null)}
					onSave={(teamId) => handleTeamSave(teamMember, teamId)}
				/>
			)}
			{parentsMember && (
				<MemberParentsDialog
					key={parentsMember.id}
					member={parentsMember}
					parents={parents}
					loading={actionLoading}
					onDismiss={() => setParentsMemberId(null)}
					onAdd={(parentId) => handleAddParent(parentsMember, parentId)}
					onRemove={(parentId) =>
						handleRemoveParent(parentsMember, parentId)
					}
				/>
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1, backgroundColor: COLORS.background },
	header: {
		flexDirection: "row",
		alignItems: "center",
		paddingHorizontal: 4,
		paddingBottom: 10,
	},
	headerText: { flex: 1 },
	headerTitle: {
		color: COLORS.white,
		fontFamily: FONTS.extraBold,
		fontSize: 21,
		lineHeight: 25,
	},
	headerSubtitle: {
		color: "rgba(255,255,255,0.78)",
		fontFamily: FONTS.regular,
		fontSize: 12,
	},
	loader: { flex: 1, alignItems: "center", justifyContent: "center" },
	content: { padding: 14, paddingBottom: 40 },
	errorCard: {
		alignItems: "center",
		gap: 10,
		backgroundColor: COLORS.white,
		borderColor: COLORS.border,
		borderWidth: 1,
		borderRadius: 16,
		padding: 20,
	},
	errorText: {
		color: COLORS.error,
		fontFamily: FONTS.regular,
		textAlign: "center",
	},
	empty: {
		alignItems: "center",
		justifyContent: "center",
		paddingVertical: 52,
		gap: 7,
	},
	emptyTitle: {
		color: COLORS.textDark,
		fontFamily: FONTS.bold,
		fontSize: 16,
	},
	emptyText: {
		color: COLORS.textLight,
		fontFamily: FONTS.regular,
		textAlign: "center",
	},
});
