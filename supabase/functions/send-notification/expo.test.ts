import { sendExpoChunk } from "./expo";

describe("Expo push transport", () => {
	it("uses an injected fetch and optional server access token", async () => {
		const fetchMock = jest.fn().mockResolvedValue(
			new Response(
				JSON.stringify({
					data: [{ status: "ok" }, { status: "error" }],
				}),
				{ status: 200 },
			),
		);

		await expect(
			sendExpoChunk(
				[{ to: "ExpoPushToken[one]" }, { to: "ExpoPushToken[two]" }],
				"server-secret",
				fetchMock,
			),
		).resolves.toEqual({ sent: 1, failed: 1 });

		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(fetchMock).toHaveBeenCalledWith(
			"https://exp.host/--/api/v2/push/send",
			expect.objectContaining({
				method: "POST",
				headers: expect.objectContaining({
					Authorization: "Bearer server-secret",
				}),
			}),
		);
	});

	it("rejects an Expo HTTP failure", async () => {
		const fetchMock = jest
			.fn()
			.mockResolvedValue(new Response("unavailable", { status: 503 }));

		await expect(
			sendExpoChunk([], null, fetchMock),
		).rejects.toThrow("Expo Push API returned HTTP 503");
	});
});
