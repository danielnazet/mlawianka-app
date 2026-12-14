import React from "react";
import { Avatar, Text } from "react-native-paper";
import { LinearGradient } from "expo-linear-gradient";
import { View } from "react-native";

import { COLORS } from "../../css/colors";
import { Profile } from "../../types/profile";
import { profileStyles } from "./ProfileStyles";

type ProfileHeroProps = {
	profile: Profile | null;
	userEmail?: string | null;
};

const getInitials = (profile: Profile | null) => {
	const firstName = profile?.first_name?.trim() ?? "";
	const lastName = profile?.last_name?.trim() ?? "";
	const initials = `${firstName[0] ?? ""}${lastName[0] ?? ""}`;
	return initials.toUpperCase() || "U";
};

const getFullName = (profile: Profile | null, userEmail?: string | null) => {
	if (!profile) {
		return userEmail ?? "Użytkownik";
	}

	const fullName = [profile.first_name, profile.last_name].filter(Boolean).join(" ");
	return fullName || "Użytkownik";
};

const getRoleLabel = (role: Profile["role"]) => {
	switch (role) {
		case "admin":
			return "Administrator klubu";
		case "coach":
			return "Trener";
		case "parent":
			return "Rodzic zawodnika";
		case "player":
			return "Zawodnik";
		case "fan":
			return "Kibic GKS Strzegowo";
		default:
			return "Użytkownik";
	}
};

export function ProfileHero({ profile, userEmail }: ProfileHeroProps) {
	return (
		<LinearGradient
			colors={[COLORS.primaryDark, COLORS.primary]}
			start={{ x: 0, y: 0 }}
			end={{ x: 1, y: 1 }}
			style={profileStyles.profileHero}
		>
			{profile?.avatar_url ? (
				<Avatar.Image
					size={82}
					source={{ uri: profile.avatar_url }}
					style={profileStyles.avatar}
				/>
			) : (
				<Avatar.Text
					size={82}
					label={getInitials(profile)}
					style={profileStyles.avatar}
					labelStyle={profileStyles.avatarLabel}
				/>
			)}
			<Text style={profileStyles.profileName}>
				{getFullName(profile, userEmail)}
			</Text>
			<View style={profileStyles.roleBadge}>
				<Text style={profileStyles.roleBadgeText}>
					{getRoleLabel(profile?.role ?? null)}
				</Text>
			</View>
		</LinearGradient>
	);
}
