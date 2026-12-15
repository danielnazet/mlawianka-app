export const REMINDER_TYPE = "monthly_payment";

export interface FeeRow {
	player_id: string;
	period_month: string;
	expected_cents: number;
	paid_cents: number;
	due_date: string;
}

export interface ParentRelation {
	parent_id: string;
	child_id: string;
}

export interface ParentProfile {
	id: string;
	role: string;
	push_token: string | null;
	push_notifications_enabled: boolean;
}

export interface PaymentReminderRecipient {
	parentId: string;
	pushToken: string;
	unpaidChildrenCount: number;
	outstandingCents: number;
	dueDates: string[];
}

export interface WarsawSchedule {
	day: number;
	hour: number;
	periodMonth: string;
	monthLabel: string;
}

export function isExpoPushToken(value: unknown): value is string {
	return (
		typeof value === "string" &&
		/^(?:ExpoPushToken|ExponentPushToken)\[[A-Za-z0-9_-]+\]$/.test(
			value.trim(),
		)
	);
}

export function getWarsawSchedule(now = new Date()): WarsawSchedule {
	const parts = Object.fromEntries(
		new Intl.DateTimeFormat("en-GB", {
			timeZone: "Europe/Warsaw",
			year: "numeric",
			month: "2-digit",
			day: "2-digit",
			hour: "2-digit",
			hourCycle: "h23",
		})
			.formatToParts(now)
			.map((part) => [part.type, part.value]),
	);
	const periodMonth = `${parts.year}-${parts.month}-01`;
	const monthLabel = new Intl.DateTimeFormat("pl-PL", {
		timeZone: "Europe/Warsaw",
		month: "long",
		year: "numeric",
	}).format(now);

	return {
		day: Number(parts.day),
		hour: Number(parts.hour),
		periodMonth,
		monthLabel,
	};
}

export function aggregatePaymentRecipients(
	fees: FeeRow[],
	relations: ParentRelation[],
	profiles: ParentProfile[],
): PaymentReminderRecipient[] {
	const outstandingByChild = new Map<
		string,
		{ outstandingCents: number; dueDate: string }
	>();

	for (const fee of fees) {
		if (
			fee.expected_cents <= 0 ||
			fee.paid_cents >= fee.expected_cents ||
			fee.paid_cents < 0
		) {
			continue;
		}

		outstandingByChild.set(fee.player_id, {
			outstandingCents: fee.expected_cents - fee.paid_cents,
			dueDate: fee.due_date,
		});
	}

	const profileById = new Map(
		profiles
			.filter(
				(profile) =>
					profile.role === "parent" &&
					profile.push_notifications_enabled &&
					isExpoPushToken(profile.push_token),
			)
			.map((profile) => [profile.id, profile]),
	);
	const recipients = new Map<
		string,
		{
			parentId: string;
			pushToken: string;
			children: Map<string, { outstandingCents: number; dueDate: string }>;
		}
	>();

	for (const relation of relations) {
		const child = outstandingByChild.get(relation.child_id);
		const parent = profileById.get(relation.parent_id);
		if (!child || !parent || !isExpoPushToken(parent.push_token)) {
			continue;
		}

		const recipient = recipients.get(parent.id) ?? {
			parentId: parent.id,
			pushToken: parent.push_token.trim(),
			children: new Map<
				string,
				{ outstandingCents: number; dueDate: string }
			>(),
		};
		recipient.children.set(relation.child_id, child);
		recipients.set(parent.id, recipient);
	}

	const seenTokens = new Set<string>();
	return [...recipients.values()]
		.sort((first, second) => first.parentId.localeCompare(second.parentId))
		.filter((recipient) => {
			if (seenTokens.has(recipient.pushToken)) {
				return false;
			}
			seenTokens.add(recipient.pushToken);
			return true;
		})
		.map((recipient) => {
			const children = [...recipient.children.values()];
			return {
				parentId: recipient.parentId,
				pushToken: recipient.pushToken,
				unpaidChildrenCount: children.length,
				outstandingCents: children.reduce(
					(total, child) => total + child.outstandingCents,
					0,
				),
				dueDates: [...new Set(children.map((child) => child.dueDate))].sort(),
			};
		});
}

export function formatReminderBody(
	recipient: Pick<
		PaymentReminderRecipient,
		"unpaidChildrenCount" | "outstandingCents" | "dueDates"
	>,
	monthLabel: string,
): string {
	const amount = new Intl.NumberFormat("pl-PL", {
		style: "currency",
		currency: "PLN",
	}).format(recipient.outstandingCents / 100);
	const lastDigit = recipient.unpaidChildrenCount % 10;
	const lastTwoDigits = recipient.unpaidChildrenCount % 100;
	const countLabel =
		recipient.unpaidChildrenCount === 1
			? "1 nieopłaconą lub częściowo opłaconą składkę"
			: lastDigit >= 2 &&
				  lastDigit <= 4 &&
				  (lastTwoDigits < 12 || lastTwoDigits > 14)
				? `${recipient.unpaidChildrenCount} nieopłacone lub częściowo opłacone składki`
				: `${recipient.unpaidChildrenCount} nieopłaconych lub częściowo opłaconych składek`;
	const earliestDueDate = recipient.dueDates[0];
	const dueLabel = earliestDueDate
		? ` Termin płatności: ${new Intl.DateTimeFormat("pl-PL", {
				day: "2-digit",
				month: "2-digit",
				year: "numeric",
				timeZone: "UTC",
			}).format(new Date(`${earliestDueDate}T00:00:00Z`))}.`
		: "";

	return `Masz ${countLabel} za ${monthLabel}. Pozostało do zapłaty ${amount}.${dueLabel} Otwórz Płatności.`;
}
