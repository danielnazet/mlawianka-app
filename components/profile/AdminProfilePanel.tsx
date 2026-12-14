import React from "react";
import { Pressable, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Avatar, Text } from "react-native-paper";
import { router } from "expo-router";

import { COLORS } from "../../css/colors";
import { profileStyles } from "./ProfileStyles";

const adminTiles = [
	{
		path: "/admin/manage_payments",
		icon: "wallet-outline",
		title: "Płatności",
		description: "Składki, wpłaty i zaległości za miesiąc",
		iconColor: COLORS.success,
	},
	{
		path: "/admin/manage_coaches",
		icon: "account-tie",
		title: "Trenerzy",
		description: "Dodawaj trenerów i sprawdzaj ich drużyny",
		iconColor: COLORS.primary,
	},
	{
		path: "/admin/manage_teams",
		icon: "shield-plus",
		title: "Drużyny",
		description: "Twórz drużyny i przypisuj trenerów",
		iconColor: COLORS.primary,
	},
	{
		path: "/admin/manage_members",
		icon: "account-group",
		title: "Członkowie",
		description: "Zarządzaj zawodnikami i rodzicami",
		iconColor: COLORS.primary,
	},
	{
		path: "/admin/manage_sponsors",
		icon: "handshake",
		title: "Sponsorzy i Partnerzy",
		description: "Zarządzaj partnerami klubu i pakietami",
		iconColor: "#D97706",
	},
] as const;

export function AdminProfilePanel() {
	return (
		<View style={profileStyles.adminPanel}>
			<View style={profileStyles.adminHeader}>
				<Avatar.Icon
					size={46}
					icon="shield-crown"
					style={profileStyles.adminIcon}
					color={COLORS.white}
				/>
				<View style={profileStyles.adminHeaderText}>
					<Text style={profileStyles.adminHeading}>Panel administratora</Text>
					<Text style={profileStyles.adminDescription}>
						Zarządzaj drużynami i trenerami klubu
					</Text>
				</View>
			</View>
			<View style={profileStyles.adminTiles}>
				{adminTiles.map((tile) => (
					<Pressable
						key={tile.path}
						onPress={() => router.push(tile.path)}
						style={({ pressed }) => [
							profileStyles.adminTile,
							pressed && profileStyles.adminTilePressed,
						]}
					>
						<View style={profileStyles.adminTileIcon}>
							<MaterialCommunityIcons
								name={tile.icon}
								size={27}
								color={tile.iconColor}
							/>
						</View>
						<Text style={profileStyles.adminTileTitle}>{tile.title}</Text>
						<Text style={profileStyles.adminTileDescription}>
							{tile.description}
						</Text>
						<MaterialCommunityIcons
							name="chevron-right"
							size={22}
							color={COLORS.textLight}
							style={profileStyles.adminTileArrow}
						/>
					</Pressable>
				))}
			</View>
		</View>
	);
}
