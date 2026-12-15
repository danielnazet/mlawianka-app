import React, { useEffect } from "react";
import {
	ActivityIndicator,
	Image,
	RefreshControl,
	ScrollView,
	View,
} from "react-native";
import { Button, Text } from "react-native-paper";
import { router } from "expo-router";

import { AddChildDialog } from "../../components/profile/AddChildDialog";
import { AdminProfilePanel } from "../../components/profile/AdminProfilePanel";
import { ParentChildrenCard } from "../../components/profile/ParentChildrenCard";
import { PaymentSummaryCard } from "../../components/payments/PaymentSummaryCard";
import { ProfileAccountCard } from "../../components/profile/ProfileAccountCard";
import { ProfileHero } from "../../components/profile/ProfileHero";
import { ProfileRoleCards } from "../../components/profile/ProfileRoleCards";
import { ProfileSettingsLink } from "../../components/profile/ProfileSettingsLink";
import {
	BecomeSponsorLink,
	SponsorProfileLinks,
} from "../../components/profile/SponsorProfileLinks";
import { profileStyles } from "../../components/profile/ProfileStyles";
import { useAuth } from "../../contexts/AuthContext";
import { COLORS } from "../../css/colors";
import { useAdminDashboard } from "../../hooks/useAdminDashboard";
import { useLogout } from "../../hooks/useLogout";
import { useProfileDetails } from "../../hooks/useProfileDetails";

function GuestRedirectLoader() {
	return (
		<View
			accessibilityLabel="Przekierowywanie do logowania"
			style={profileStyles.loadingContainer}
		>
			<Image
				accessibilityIgnoresInvertColors
				source={require("../assets/logo_gks.png")}
				style={profileStyles.redirectLogo}
			/>
			<ActivityIndicator size="large" color={COLORS.primary} />
		</View>
	);
}

export default function ProfileScreen() {
	const { user, profile, refreshProfile } = useAuth();
	const details = useProfileDetails({ profile, refreshProfile });
	const { handleLogout, logoutLoading } = useLogout();
	const isParent = profile?.role === "parent";
	const dashboard = useAdminDashboard(profile?.role === "admin");
	const handleRefresh = async () => {
		await Promise.all([details.handleRefresh(), dashboard.refresh()]);
	};

	useEffect(() => {
		if (!user) {
			router.replace("/auth/login");
		}
	}, [user]);

	if (!user) {
		return <GuestRedirectLoader />;
	}

	if (details.loading) {
		return (
			<View style={profileStyles.loadingContainer}>
				<ActivityIndicator size="large" color={COLORS.primary} />
				<Text style={profileStyles.loadingText}>Wczytywanie profilu…</Text>
			</View>
		);
	}

	return (
		<View style={profileStyles.screen}>
			<ScrollView
				showsVerticalScrollIndicator={false}
				contentContainerStyle={profileStyles.scrollContent}
				refreshControl={
					<RefreshControl
						refreshing={details.refreshing || dashboard.refreshing}
						onRefresh={() => void handleRefresh()}
						colors={[COLORS.primary]}
						tintColor={COLORS.primary}
					/>
				}
			>
				<ProfileHero profile={profile} userEmail={user.email} />
				{details.loadError && (
					<View style={profileStyles.loadErrorBanner}>
						<Text style={profileStyles.loadErrorText}>{details.loadError}</Text>
						<Button
							compact
							mode="text"
							onPress={details.handleRefresh}
							loading={details.refreshing}
							accessibilityLabel="Spróbuj ponownie pobrać profil"
						>
							Ponów
						</Button>
					</View>
				)}

				{isParent ? (
					<>
						<ParentChildrenCard
							childProfiles={details.childrenList}
							onAddChild={() => details.setAddChildModalVisible(true)}
						/>
						<PaymentSummaryCard />
						<ProfileSettingsLink />
					</>
				) : (
					<>
						<ProfileAccountCard profile={profile} userEmail={user.email} />
						<ProfileRoleCards
							profile={profile}
							teamName={details.teamName}
							coachTeam={details.coachTeam}
						/>
						{profile?.role === "admin" && (
							<AdminProfilePanel dashboard={dashboard} />
						)}
						<ProfileSettingsLink compact />
						<SponsorProfileLinks />
						<Button
							mode="outlined"
							icon="logout"
							onPress={handleLogout}
							loading={logoutLoading}
							disabled={logoutLoading}
							textColor={COLORS.error}
							contentStyle={profileStyles.logoutButtonContent}
							style={profileStyles.logoutButton}
							labelStyle={profileStyles.logoutButtonLabel}
						>
							Wyloguj się
						</Button>
						<BecomeSponsorLink />
					</>
				)}

				<Text style={profileStyles.versionText}>GKS Strzegowo</Text>
			</ScrollView>

			<AddChildDialog
				visible={isParent && details.addChildModalVisible}
				firstName={details.newChildFirstName}
				lastName={details.newChildLastName}
				birthYear={details.newChildBirthYear}
				suggestedTeam={details.suggestedNewChildTeam}
				loading={details.addChildLoading}
				onDismiss={() => details.setAddChildModalVisible(false)}
				onFirstNameChange={details.setNewChildFirstName}
				onLastNameChange={details.setNewChildLastName}
				onBirthYearChange={details.setNewChildBirthYear}
				onSubmit={details.handleAddChild}
			/>
		</View>
	);
}
