/// <reference types="jest" />
import { supabase } from "./supabase";
import {
	PushNotificationError,
	sendExpoPushNotification,
} from "./notifications";

jest.mock("./supabase", () => ({
	supabase: {
		functions: {
			invoke: jest.fn(),
		},
	},
}));

const mockInvoke = supabase.functions.invoke as jest.Mock;

describe("client push notification delivery", () => {
	beforeEach(() => {
		mockInvoke.mockReset();
	});

	it("invokes the protected Edge Function with the complete audience", async () => {
		mockInvoke.mockResolvedValue({
			data: { recipients: 4, sent: 4, failed: 0 },
			error: null,
		});

		await expect(
			sendExpoPushNotification({
				title: "Nowy trening",
				body: "Trening grupy",
				targetTeamIds: [3],
				data: { screen: "/training" },
			}),
		).resolves.toEqual({ recipients: 4, sent: 4, failed: 0 });

		expect(mockInvoke).toHaveBeenCalledWith("send-notification", {
			body: {
				title: "Nowy trening",
				body: "Trening grupy",
				data: { screen: "/training" },
				targetTeamIds: [3],
				isImportant: false,
			},
		});
	});

	it("throws an explicit error for function and Expo delivery failures", async () => {
		mockInvoke.mockResolvedValueOnce({
			data: null,
			error: new Error("Unauthorized"),
		});
		await expect(
			sendExpoPushNotification({ title: "T", body: "B" }),
		).rejects.toBeInstanceOf(PushNotificationError);

		mockInvoke.mockResolvedValueOnce({
			data: { recipients: 3, sent: 2, failed: 1 },
			error: null,
		});
		await expect(
			sendExpoPushNotification({ title: "T", body: "B" }),
		).rejects.toMatchObject({
			name: "PushNotificationError",
			result: { recipients: 3, sent: 2, failed: 1 },
		});
	});
});
