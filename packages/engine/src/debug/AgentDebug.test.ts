import { afterEach, describe, expect, it, vi } from "vitest";
import type { BaseScene } from "../scenes/BaseScene";
import { type AgentDebugApi, installAgentDebug } from "./AgentDebug";

afterEach(() => vi.restoreAllMocks());

describe("virtual-clock frame capture", () => {
	it("captures the final simulation subframe, matching post-step telemetry", async () => {
		let simulatedFrame = 0;
		let capturedFrame = -1;
		let pending: ((image: HTMLImageElement) => void) | undefined;
		const game = {
			loop: {
				lastTime: 0,
				smoothStep: true,
				sleep: vi.fn(),
				wake: vi.fn(),
				step: () => {
					simulatedFrame++;
					if (pending) {
						capturedFrame = simulatedFrame;
						const callback = pending;
						pending = undefined;
						callback({ width: 1920, height: 1080 } as HTMLImageElement);
					}
				},
			},
			renderer: {
				snapshot: (callback: (image: HTMLImageElement) => void) => {
					pending = callback;
				},
			},
		};
		vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
			drawImage: vi.fn(),
		} as unknown as CanvasRenderingContext2D);
		vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(
			"data:image/png;base64,test",
		);
		installAgentDebug({ game } as unknown as BaseScene);
		const api = (window as unknown as { __anima: AgentDebugApi }).__anima;
		await api.captureFrame({ stepMs: 1000 / 24, format: "png" });
		expect(simulatedFrame).toBe(3);
		expect(capturedFrame).toBe(simulatedFrame);
		await api.captureFrame({ stepMs: 1000 / 24, format: "png" });
		expect(simulatedFrame).toBe(6);
		expect(capturedFrame).toBe(simulatedFrame);
		expect(game.loop.sleep).toHaveBeenCalledTimes(1);
	});
});
