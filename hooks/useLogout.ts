import { useState } from "react";
import { Alert } from "react-native";
import { router } from "expo-router";

import { supabase } from "../lib/supabase";

export function useLogout() {
	const [logoutLoading, setLogoutLoading] = useState(false);

	const handleLogout = async () => {
		setLogoutLoading(true);

		try {
			const { error } = await supabase.auth.signOut();

			if (error && error.message !== "Auth session missing!") {
				throw error;
			}

			router.replace("/news");
		} catch (error) {
			console.error("Logout error:", error);
			Alert.alert("Nie udało się wylogować", "Spróbuj ponownie za chwilę.");
		} finally {
			setLogoutLoading(false);
		}
	};

	return { handleLogout, logoutLoading };
}
