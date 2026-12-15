import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { Platform } from "react-native";
import { supabase } from "./supabase";

export type PushPermissionState = "granted" | "denied" | "unavailable";

export async function getPushPermissionState(): Promise<PushPermissionState> {
	if (Platform.OS === "web") return "unavailable";
	const permission = await Notifications.getPermissionsAsync();
	return permission.granted || permission.status === "granted"
		? "granted"
		: "denied";
}

export async function registerEnabledPushToken(): Promise<
	"registered" | "permission-denied" | "unavailable"
> {
	if (Platform.OS === "web") return "unavailable";
	const permission = await Notifications.getPermissionsAsync();
	if (!permission.granted && permission.status !== "granted") {
		await updatePushPreference(true, null);
		return "permission-denied";
	}

	const projectId =
		Constants.expoConfig?.extra?.eas?.projectId ??
		Constants.easConfig?.projectId;
	if (!projectId) {
		throw new Error("Brak identyfikatora projektu Expo dla powiadomień push.");
	}

	const { data: token } = await Notifications.getExpoPushTokenAsync({
		projectId,
	});
	if (!token) {
		throw new Error("Expo nie zwróciło tokenu powiadomień push.");
	}

	await updatePushPreference(true, token);
	return "registered";
}

export async function enablePushNotifications(): Promise<
	"enabled" | "permission-denied" | "unavailable"
> {
	if (Platform.OS === "web") return "unavailable";
	const permission = await Notifications.requestPermissionsAsync();
	if (!permission.granted && permission.status !== "granted") {
		return "permission-denied";
	}
	await registerEnabledPushToken();
	return "enabled";
}

export async function disablePushNotifications(): Promise<void> {
	await updatePushPreference(false, null);
}

export async function updatePushPreference(
	enabled: boolean,
	token: string | null,
): Promise<void> {
	const { error } = await supabase.rpc(
		"set_my_push_notifications_enabled",
		{
			p_enabled: enabled,
			p_token: token,
		},
	);
	if (error) {
		throw new Error(`Nie udało się zapisać ustawień powiadomień: ${error.message}`);
	}
}
