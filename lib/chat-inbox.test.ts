/// <reference types="jest" />

import {
	ChatInboxItem,
	filterChatInbox,
	sortChatInbox,
	splitChatInbox,
} from "./chat-inbox";

const item = (overrides: Partial<ChatInboxItem>): ChatInboxItem => ({
	contact_id: "contact",
	conversation_id: null,
	kind: "direct",
	first_name: "Anna",
	last_name: "Nowak",
	role: "parent",
	team_name: "Juniorzy",
	avatar_url: null,
	last_message: null,
	last_message_at: null,
	unread_count: 0,
	...overrides,
});

describe("chat inbox", () => {
	it("places recent conversations before new contacts", () => {
		const result = sortChatInbox([
			item({ contact_id: "new", first_name: "Alicja" }),
			item({
				contact_id: "older",
				first_name: "Bartek",
				last_message: "Starsza",
				last_message_at: "2026-12-14T10:00:00Z",
			}),
			item({
				contact_id: "recent",
				first_name: "Celina",
				last_message: "Najnowsza",
				last_message_at: "2026-12-15T10:00:00Z",
			}),
		]);

		expect(result.map((entry) => entry.contact_id)).toEqual([
			"recent",
			"older",
			"new",
		]);
	});

	it("groups items without a message as new contacts", () => {
		const result = splitChatInbox([
			item({ contact_id: "empty", last_message_at: null }),
			item({
				contact_id: "conversation",
				last_message: "Cześć",
				last_message_at: "2026-12-15T10:00:00Z",
			}),
		]);

		expect(result.conversations.map((entry) => entry.contact_id)).toEqual([
			"conversation",
		]);
		expect(result.newContacts.map((entry) => entry.contact_id)).toEqual([
			"empty",
		]);
	});

	it("searches names, teams, previews, and staff metadata", () => {
		const staff = item({
			kind: "staff",
			contact_id: null,
			first_name: "Czat sztabu",
			last_name: null,
			role: "staff",
		});
		const parent = item({ team_name: "Orliki 2016", last_message: "Trening" });

		expect(filterChatInbox([staff], "trenerzy")).toEqual([staff]);
		expect(filterChatInbox([parent], "orliki")).toEqual([parent]);
		expect(filterChatInbox([parent], "trening")).toEqual([parent]);
	});
});
