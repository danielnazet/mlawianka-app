import React from "react";
import { Pressable, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Text } from "react-native-paper";

import { COLORS } from "../../css/colors";
import { profileStyles } from "./ProfileStyles";

type ProfileSettingsLinkProps = {
	compact?: boolean;
};

export function ProfileSettingsLink({
	compact = false,
}: ProfileSettingsLinkProps) {
	return (
		<Pressable
			accessibilityRole="button"
			accessibilityLabel="Otwórz ustawienia konta"
			onPress={() => router.push("/profile/settings")}
			style={({ pressed }) => [
				profileStyles.settingsLink,
				compact && profileStyles.settingsLinkCompact,
				pressed && profileStyles.settingsLinkPressed,
			]}
		>
			<View style={profileStyles.settingsLinkIcon}>
				<MaterialCommunityIcons
					name="cog-outline"
					size={22}
					color={COLORS.primary}
				/>
			</View>
			<View style={profileStyles.settingsLinkText}>
				<Text style={profileStyles.settingsLinkTitle}>Ustawienia konta</Text>
				<Text style={profileStyles.settingsLinkSubtitle}>
					Dane konta, powiadomienia i informacje o klubie
				</Text>
			</View>
			<MaterialCommunityIcons
				name="chevron-right"
				size={22}
				color={COLORS.textLight}
			/>
		</Pressable>
	);
}
