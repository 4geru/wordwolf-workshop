import { describe, it, expect } from "vitest";
import { voteResultFlex } from "./flex.js";
import { iconUrlFor, ICON_BASE_URL } from "./icons.js";
import { startGame, vote } from "../game/game.js";
import type { Vote } from "../game/types.js";

describe("iconUrlFor", () => {
    it("CPUの名前からアイコンのURLが決まる", () => {
        expect(iconUrlFor("アキ")).toBe(`${ICON_BASE_URL}/aki.png`);
        expect(iconUrlFor("ハル")).toBe(`${ICON_BASE_URL}/haru.png`);
        expect(iconUrlFor("ナツ")).toBe(`${ICON_BASE_URL}/natsu.png`);
    });
    it("知らない名前は undefined", () => {
        expect(iconUrlFor("タロウ")).toBeUndefined();
    });
});

describe("voteResultFlex", () => {
    const game = startGame();
    const votes: Vote[] = game.cpus.map((cpu) => ({ voter: cpu.name, target: "あなた", reason: "" }));
    const result = vote(game, game.cpus[0]!.name, votes);
    const flex = voteResultFlex(game, result);

    it("flex で altText が400文字以内", () => {
        expect(flex.type).toBe("flex");
        expect(flex.altText.length).toBeGreaterThan(0);
        expect(flex.altText.length).toBeLessThanOrEqual(400);
    });
    it("カードに両方のお題が入っている", () => {
        const json = JSON.stringify(flex.contents);
        expect(json).toContain(game.wolf.word);
        expect(json).toContain(game.majority.word);
    });
});
