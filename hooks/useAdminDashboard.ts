import { useCallback, useEffect, useState } from "react";

import {
	getCurrentPeriodMonth,
	getPeriodPaymentSummary,
} from "../lib/payments";
import { supabase } from "../lib/supabase";
import { PlayerMonthlyFee } from "../types/payment";

type DashboardPlayer = {
	id: string;
	team_id: number | null;
};

type DashboardFee = Pick<
	PlayerMonthlyFee,
	"period_month" | "expected_cents" | "paid_cents"
>;

export type AdminDashboardStats = {
	periodMonth: string;
	activePlayers: number;
	activeTeams: number;
	paidCents: number;
	outstandingFees: number;
	playersWithoutTeam: number;
};

export function useAdminDashboard(enabled: boolean) {
	const periodMonth = getCurrentPeriodMonth();
	const [stats, setStats] = useState<AdminDashboardStats | null>(null);
	const [loading, setLoading] = useState(enabled);
	const [refreshing, setRefreshing] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const loadDashboard = useCallback(
		async (showLoader: boolean) => {
			if (!enabled) {
				setLoading(false);
				return;
			}

			if (showLoader) {
				setLoading(true);
			} else {
				setRefreshing(true);
			}

			try {
				const [
					{ data: players, error: playersError },
					{ data: teams, error: teamsError },
					{ data: fees, error: feesError },
				] = await Promise.all([
					supabase
						.from("profiles")
						.select("id, team_id")
						.eq("role", "player"),
					supabase
						.from("teams")
						.select("id")
						.eq("is_active", true),
					supabase
						.from("player_monthly_fees")
						.select("period_month, expected_cents, paid_cents")
						.eq("period_month", periodMonth),
				]);

				if (playersError) {
					throw playersError;
				}
				if (teamsError) {
					throw teamsError;
				}
				if (feesError) {
					throw feesError;
				}

				const dashboardPlayers = (players ?? []) as DashboardPlayer[];
				const paymentSummary = getPeriodPaymentSummary(
					(fees ?? []) as DashboardFee[],
					periodMonth,
				);

				setStats({
					periodMonth,
					activePlayers: dashboardPlayers.length,
					activeTeams: teams?.length ?? 0,
					paidCents: paymentSummary.totalPaidCents,
					outstandingFees: paymentSummary.dueCount,
					playersWithoutTeam: dashboardPlayers.filter(
						(player) => player.team_id === null,
					).length,
				});
				setError(null);
			} catch (loadError) {
				console.error("Error loading admin dashboard:", loadError);
				setError("Nie udało się pobrać danych dashboardu.");
			} finally {
				setLoading(false);
				setRefreshing(false);
			}
		},
		[enabled, periodMonth],
	);

	useEffect(() => {
		const loadTimer = setTimeout(() => {
			void loadDashboard(true);
		}, 0);

		return () => clearTimeout(loadTimer);
	}, [loadDashboard]);

	const refresh = useCallback(() => loadDashboard(false), [loadDashboard]);

	return { stats, loading, refreshing, error, refresh };
}
