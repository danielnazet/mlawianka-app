import { useCallback, useEffect, useState } from "react";

import { getCurrentPeriodMonth, parseAmountToCents } from "../lib/payments";
import { supabase } from "../lib/supabase";
import {
	MembershipFeeSettings,
	PlayerMonthlyFee,
} from "../types/payment";

const feeSelect =
	"*, player:profiles!player_monthly_fees_player_id_fkey(id, first_name, last_name, team_id, teams(name))";

export function useAdminPayments(enabled: boolean) {
	const [periodMonth, setPeriodMonth] = useState(getCurrentPeriodMonth());
	const [settings, setSettings] = useState<MembershipFeeSettings | null>(null);
	const [fees, setFees] = useState<PlayerMonthlyFee[]>([]);
	const [loading, setLoading] = useState(true);
	const [actionLoading, setActionLoading] = useState(false);
	const [loadError, setLoadError] = useState<string | null>(null);

	const loadPayments = useCallback(async () => {
		if (!enabled) {
			return;
		}

		const [{ data: settingsData, error: settingsError }, { data: feeData, error }] =
			await Promise.all([
				supabase
					.from("membership_fee_settings")
					.select("*")
					.eq("id", 1)
					.maybeSingle(),
				supabase
					.from("player_monthly_fees")
					.select(feeSelect)
					.eq("period_month", periodMonth)
					.order("player_id", { ascending: true }),
			]);

		if (settingsError) {
			throw settingsError;
		}
		if (error) {
			throw error;
		}

		setSettings((settingsData as MembershipFeeSettings | null) ?? null);
		setFees((feeData ?? []) as PlayerMonthlyFee[]);
		setLoadError(null);
	}, [enabled, periodMonth]);

	useEffect(() => {
		let active = true;
		const loadTimer = setTimeout(() => {
			setLoading(true);
			void loadPayments()
				.catch((error) => {
					console.error("Error loading payments:", error);
					setLoadError("Nie udało się pobrać danych płatności.");
				})
				.finally(() => {
					if (active) {
						setLoading(false);
					}
				});
		}, 0);

		return () => {
			active = false;
			clearTimeout(loadTimer);
		};
	}, [loadPayments]);

	const saveSettings = async (
		amount: string,
		dueDay: string,
		activeSetting: boolean,
	) => {
		const amountCents = parseAmountToCents(amount);
		const parsedDueDay = Number(dueDay);
		if (amountCents === null || amountCents <= 0) {
			throw new Error("Podaj prawidłową kwotę składki.");
		}
		if (!Number.isInteger(parsedDueDay) || parsedDueDay < 1 || parsedDueDay > 28) {
			throw new Error("Dzień płatności musi być liczbą od 1 do 28.");
		}

		setActionLoading(true);
		try {
			const { error } = await supabase.rpc("upsert_membership_fee_settings", {
				p_amount_cents: amountCents,
				p_due_day: parsedDueDay,
				p_active: activeSetting,
			});
			if (error) {
				throw error;
			}
			await loadPayments();
		} finally {
			setActionLoading(false);
		}
	};

	const ensureMonth = async () => {
		setActionLoading(true);
		try {
			const { data, error } = await supabase.rpc("ensure_monthly_fees", {
				p_period_month: periodMonth,
			});
			if (error) {
				throw error;
			}
			await loadPayments();
			return Number(data ?? 0);
		} finally {
			setActionLoading(false);
		}
	};

	const recordPayment = async (
		feeId: number,
		paidCents: number,
		paidAt: string | null,
		note: string,
	) => {
		setActionLoading(true);
		try {
			const { error } = await supabase.rpc("record_fee_payment", {
				p_fee_id: feeId,
				p_paid_cents: paidCents,
				p_paid_at: paidAt,
				p_note: note.trim() || null,
			});
			if (error) {
				throw error;
			}
			await loadPayments();
		} finally {
			setActionLoading(false);
		}
	};

	return {
		periodMonth,
		setPeriodMonth,
		settings,
		fees,
		loading,
		actionLoading,
		loadError,
		loadPayments,
		saveSettings,
		ensureMonth,
		recordPayment,
	};
}
