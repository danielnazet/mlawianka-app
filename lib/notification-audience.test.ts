/// <reference types="jest" />

import { isAudienceForTeams } from "./notification-audience";

describe("notification audience visibility", () => {
	it("shows public and academy-wide items to all authenticated users", () => {
		expect(isAudienceForTeams({ is_public: true, target_team_ids: [9] }, [])).toBe(true);
		expect(isAudienceForTeams({ target_team_ids: null }, [])).toBe(true);
	});

	it("shows targeted items only to an intersecting reachable team", () => {
		expect(
			isAudienceForTeams({ target_team_ids: [2, 3] }, [3, 4]),
		).toBe(true);
		expect(isAudienceForTeams({ target_team_ids: [2] }, [3, 4])).toBe(false);
		expect(isAudienceForTeams({ team_id: 2 }, [3, 4])).toBe(false);
	});

	it("allows admins to inspect every operational audience", () => {
		expect(isAudienceForTeams({ target_team_ids: [2] }, [], true)).toBe(true);
	});
});
