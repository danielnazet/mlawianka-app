/// <reference types="jest" />

import fs from "node:fs";
import path from "node:path";

const migration = fs.readFileSync(
	path.join(
		process.cwd(),
		"supabase",
		"migrations",
		"20261215150000_chat_inbox_read_tracking.sql",
	),
	"utf8",
);

describe("chat security migration", () => {
	it("excludes child profiles and accounts without authentication", () => {
		expect(migration).toMatch(/pc\.child_id = me\.id/);
		expect(migration).toMatch(/pc\.child_id = other_user\.id/);
		expect(migration).toMatch(/from auth\.users u/);
		expect(migration).toMatch(/where u\.id = other_user\.id/);
	});

	it("keeps legacy fans restricted to administrators", () => {
		expect(migration).toMatch(
			/when me\.role = 'fan' or other_user\.role = 'fan' then false/,
		);
		expect(migration).toMatch(
			/other_user\.role = 'admin'\s+and me\.role in \('parent', 'player', 'coach', 'fan'\)/,
		);
	});

	it("lets an administrator reach every other allowed account profile", () => {
		expect(migration).toMatch(
			/when me\.role = 'admin'\s+and other_user\.role in \('admin', 'parent', 'player', 'coach', 'fan'\)/,
		);
	});

	it("authorizes parents through child relationships and players through their own team", () => {
		expect(migration).toMatch(
			/other_user\.role = 'player'\s+and t\.id = other_user\.team_id/,
		);
		expect(migration).toMatch(/me\.role = 'player'\s+and t\.id = me\.team_id/);
		expect(migration).toMatch(
			/other_user\.role = 'parent'\s+and exists \(/,
		);
		expect(migration).toMatch(/me\.role = 'parent'\s+and exists \(/);
	});

	it("checks membership before marking a conversation read", () => {
		const markRead = migration.match(
			/create or replace function public\.mark_chat_read[\s\S]+?end;\s+\$\$;/,
		)?.[0];
		expect(markRead).toBeTruthy();
		expect(markRead).toMatch(/public\.can_access_chat\(p_conversation_id\)/);
		expect(markRead).toMatch(/user_id, last_read_at/);
		expect(markRead).toMatch(/values \(p_conversation_id, v_me, now\(\)\)/);
	});

	it("creates direct conversations atomically after rechecking access", () => {
		const directChat = migration.match(
			/create or replace function public\.get_or_create_direct_chat[\s\S]+?end;\s+\$\$;/,
		)?.[0];
		expect(directChat).toBeTruthy();
		expect(directChat).toMatch(/public\.can_chat_with\(p_other_user_id\)/);
		expect(directChat).toMatch(/pg_advisory_xact_lock/);
		expect(directChat).toMatch(/on conflict \(conversation_id, user_id\) do nothing/);
	});

	it("does not grant authenticated users direct writes to other read states", () => {
		expect(migration).toMatch(/using \(user_id = auth\.uid\(\)\)/);
		expect(migration).toMatch(
			/with check \(user_id = auth\.uid\(\)\)/,
		);
		expect(migration).toMatch(
			/grant update \(last_read_at\) on public\.chat_members to authenticated/,
		);
		expect(migration).not.toMatch(
			/grant (insert|all) on public\.chat_members to authenticated/,
		);
	});
});
