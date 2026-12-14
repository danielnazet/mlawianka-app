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
import {
	BecomeSponsorLink,
	SponsorProfileLinks,
} from "../../components/profile/SponsorProfileLinks";
import { profileStyles } from "../../components/profile/ProfileStyles";
import { useAuth } from "../../contexts/AuthContext";
import { COLORS } from "../../css/colors";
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
						refreshing={details.refreshing}
						onRefresh={details.handleRefresh}
						colors={[COLORS.primary]}
						tintColor={COLORS.primary}
					/>
				}
			>
				<ProfileHero profile={profile} userEmail={user.email} />
				<ProfileAccountCard profile={profile} userEmail={user.email} />
				<ProfileRoleCards
					profile={profile}
					teamName={details.teamName}
					coachTeam={details.coachTeam}
				/>

				{profile?.role === "parent" && (
					<>
						<ParentChildrenCard
							profile={profile}
							childProfiles={details.childrenList}
							onAddChild={() => details.setAddChildModalVisible(true)}
						/>
						<PaymentSummaryCard />
					</>
				)}

				{profile?.role === "admin" && <AdminProfilePanel />}

				<SponsorProfileLinks />

				<Button
					mode="outlined"
					icon="logout"
					onPress={details.handleLogout}
					loading={details.logoutLoading}
					disabled={details.logoutLoading}
					textColor={COLORS.error}
					contentStyle={profileStyles.logoutButtonContent}
					style={profileStyles.logoutButton}
					labelStyle={profileStyles.logoutButtonLabel}
				>
					Wyloguj się
				</Button>

				<BecomeSponsorLink />

				<Text style={profileStyles.versionText}>GKS Strzegowo</Text>
			</ScrollView>

			<AddChildDialog
				visible={details.addChildModalVisible}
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
