import { describe, it, expect } from "vitest";
import { formatHistory } from "./history.js";
import { startGame, talk } from "../game/game.js";

describe("formatHistory", () => {
    it("4発言ごとにラウンドの見出しを入れる", () => {
        let game = startGame();
        game = talk(game, "1回目").game;
        game = talk(game, "2回目").game;
        const lines = formatHistory(game).split("\n");
        expect(lines[0]).toBe("【ラウンド1】");
        expect(lines[1]).toBe("あなた「1回目」");
        expect(lines[6]).toBe("あなた「2回目」");
        expect(lines[5]).toBe("【ラウンド2】");
    });
    it("会話がなければ空文字", () => {
        expect(formatHistory(startGame())).toBe("");
    });
});
