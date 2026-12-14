import React from "react";
import { View } from "react-native";
import { Avatar, Divider, Text } from "react-native-paper";

import { COLORS } from "../../css/colors";
import { profileStyles } from "./ProfileStyles";

type ProfileInfoRowProps = {
	icon: string;
	label: string;
	value: string;
	last?: boolean;
};

export function ProfileInfoRow({
	icon,
	label,
	value,
	last = false,
}: ProfileInfoRowProps) {
	return (
		<>
			<View style={profileStyles.infoRow}>
				<Avatar.Icon
					size={40}
					icon={icon}
					color={COLORS.primary}
					style={profileStyles.infoIcon}
				/>
				<View style={profileStyles.infoContent}>
					<Text style={profileStyles.infoLabel}>{label}</Text>
					<Text style={profileStyles.infoValue} selectable>
						{value}
					</Text>
				</View>
			</View>
			{!last && <Divider style={profileStyles.divider} />}
		</>
	);
}
