export type ChatRole =
	| "admin"
	| "coach"
	| "parent"
	| "player"
	| "fan"
	| "staff";

export type ChatContact = {
	contact_id: string | null;
	conversation_id: string | null;
	kind: "direct" | "staff";
	first_name: string | null;
	last_name: string | null;
	role: ChatRole;
	team_name: string | null;
	avatar_url: string | null;
};

export type InboxItem = ChatContact & {
	last_message: string | null;
	last_message_at: string | null;
	unread_count: number;
};

export type ActiveChat = {
	id: string;
	kind: ChatContact["kind"];
	title: string;
	subtitle?: string;
	contactId?: string;
};

export type ChatMessage = {
	id: number | string;
	conversation_id: string;
	sender_id: string;
	sender_name: string;
	content: string;
	created_at: string;
};
