import { useCallback, useEffect, useState } from "react";

import {
	getCurrentPeriodMonth,
	mapPaymentFeeRelation,
	paymentFeeSelect,
} from "../lib/payments";
import { supabase } from "../lib/supabase";
import {
	ParentPaymentSummary,
	PlayerMonthlyFeeRelation,
} from "../types/payment";

export function useParentPayments(
	enabled: boolean,
	periodMonth: string | null = getCurrentPeriodMonth(),
) {
	const [payments, setPayments] = useState<ParentPaymentSummary[]>([]);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const loadPayments = useCallback(async () => {
		if (!enabled) {
			return;
		}

		setLoading(true);
		setError(null);
		try {
			let query = supabase
				.from("player_monthly_fees")
				.select(paymentFeeSelect);

			if (periodMonth) {
				query = query.eq("period_month", periodMonth);
			}

			const { data, error: queryError } = await query.order(
				"period_month",
				{ ascending: false },
			);

			if (queryError) {
				throw queryError;
			}
			setPayments(
				((data ?? []) as PlayerMonthlyFeeRelation[]).map(
					mapPaymentFeeRelation,
				),
			);
		} catch (loadError) {
			console.error("Error loading parent payments:", loadError);
			setError("Nie udało się pobrać składek.");
		} finally {
			setLoading(false);
		}
	}, [enabled, periodMonth]);

	useEffect(() => {
		const loadTimer = setTimeout(() => {
			void loadPayments();
		}, 0);

		return () => clearTimeout(loadTimer);
	}, [loadPayments]);

	return { periodMonth, payments, loading, error, refresh: loadPayments };
}
