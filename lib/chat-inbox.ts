import type { InboxItem } from "../types/chat";

export type ChatInboxItem = InboxItem;

export function getChatInboxName(item: ChatInboxItem) {
	return `${item.first_name ?? ""} ${item.last_name ?? ""}`.trim() || "Czat";
}

export function sortChatInbox(items: ChatInboxItem[]) {
	return [...items].sort((left, right) => {
		const leftHasMessage = Boolean(left.last_message_at);
		const rightHasMessage = Boolean(right.last_message_at);
		if (leftHasMessage !== rightHasMessage) return leftHasMessage ? -1 : 1;

		const byMessageTime =
			new Date(right.last_message_at ?? 0).getTime() -
			new Date(left.last_message_at ?? 0).getTime();
		if (byMessageTime !== 0) return byMessageTime;

		return getChatInboxName(left).localeCompare(getChatInboxName(right), "pl");
	});
}

export function splitChatInbox(items: ChatInboxItem[]) {
	const sorted = sortChatInbox(items);
	return {
		conversations: sorted.filter((item) => item.last_message_at !== null),
		newContacts: sorted.filter((item) => item.last_message_at === null),
	};
}

export function filterChatInbox(items: ChatInboxItem[], query: string) {
	const normalizedQuery = query.trim().toLocaleLowerCase("pl");
	if (!normalizedQuery) return items;

	return items.filter((item) =>
		[
			getChatInboxName(item),
			item.team_name,
			item.last_message,
			item.role === "staff" ? "sztab administratorzy trenerzy" : item.role,
		]
			.filter(Boolean)
			.some((value) => value?.toLocaleLowerCase("pl").includes(normalizedQuery)),
	);
}

