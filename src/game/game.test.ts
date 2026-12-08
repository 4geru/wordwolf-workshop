import { describe, it, expect, vi } from "vitest";
import { startGame, talk, vote, randomVotes } from "./game.js";
import type { Game, Vote } from "./types.js";

describe("startGame", () => {
    it("トーク中のラウンド1から始まる", () => {
        const game = startGame();
        expect(game.phase).toBe("TALKING");
        expect(game.round).toBe(1);
    });
    it("CPUは3人いる", () => {
        const game = startGame();
        expect(game.cpus.length).toBe(3);
    });
    it("ウルフはユーザを含めてちょうど1人", () => {
        const game = startGame();
        const cpuwolves = game.cpus.filter((cpu) => cpu.isWolf).length;
        const userWolf = game.userIsWolf ? 1 : 0;
        expect( cpuwolves + userWolf ).toBe(1);
    });
    it("乱数が大きい時はユーザがウルフになる", () => {
        vi.spyOn(Math, "random").mockReturnValue(0.99);
        const game = startGame();
        expect(game.userIsWolf).toBe(true);
        expect(game.cpus.every((cpu) => !cpu.isWolf)).toBe(true);
        vi.restoreAllMocks();
    });
    it("多数派とウルフのお題は違う", () => {
        const game = startGame();
        expect(game.wolf.word).not.toBe(game.majority.word);
    });
});

describe("talk", () => {
    it("ラウンド1で呼ぶと、ラウンド2のTALKINGになる", () => {
        const game = startGame();
        const gameTalk = talk(game, "テスト");
        expect(gameTalk.game.round).toBe(2);
        expect(gameTalk.game.phase).toBe("TALKING");
    });
    it("ラウンド3で呼ぶと、VOTING になる", () => {
        const game: Game = { ...startGame(), round:3 };
        const gameTalk = talk(game, "テスト");
        expect(gameTalk.game.phase).toBe("VOTING");
    });
    it("CPU3人が順番に1回ずつ発言する", () => {
        const result = talk(startGame(), "テスト");
        expect(result.speeches.map((s) => s.name)).toEqual(["アキ", "ハル", "ナツ"]);
    });
    it("履歴にユーザーとCPUの発言が追加される", () => {
        const result = talk(startGame(), "こんにちは");
        expect(result.game.history.length).toBe(4);
        expect(result.game.history[0]).toEqual({ name: "あなた", text: "こんにちは"});
    })
    it("元のgameは書き変わっていない", () => {
        const game = startGame();
        talk(game, "テスト");
        expect(game.round).toBe(1)
    });
});

// アキがウルフのゲーム（投票のテスト用。ウルフを決め打ちにする）
const gameWithCpuWolf = (): Game => ({
    ...startGame(),
    userIsWolf: false,
    cpus: [
        { name: "アキ", isWolf: true },
        { name: "ハル", isWolf: false },
        { name: "ナツ", isWolf: false },
    ],
});

// テスト用に1票を作る
const v = (voter: string, target: string): Vote => ({ voter, target, reason: "" });

describe("vote", () => {
    it("ウルフ（アキ）に票が集まると、あなたの勝ち", () => {
        const result = vote(gameWithCpuWolf(), "アキ", [v("アキ", "ハル"), v("ハル", "アキ"), v("ナツ", "アキ")]);
        expect(result.win).toBe(true);
    });
    it("ウルフ以外に票が集まると、あなたの負け", () => {
        const result = vote(gameWithCpuWolf(), "ハル", [v("アキ", "ハル"), v("ハル", "ナツ"), v("ナツ", "ハル")]);
        expect(result.win).toBe(false);
    });
    it("同数のときは、ウルフの勝ち（あなたの負け）", () => {
        const result = vote(gameWithCpuWolf(), "アキ", [v("アキ", "ハル"), v("ハル", "アキ"), v("ナツ", "ハル")]);
        expect(result.win).toBe(false);
    });
    it("あなたがウルフで、あなたに票が集まると、あなたの負け", () => {
        const game: Game = {
            ...gameWithCpuWolf(),
            userIsWolf: true,
            cpus: [{ name: "アキ", isWolf: false }, { name: "ハル", isWolf: false }, { name: "ナツ", isWolf: false }],
        };
        const result = vote(game, "アキ", [v("アキ", "あなた"), v("ハル", "あなた"), v("ナツ", "あなた")]);
        expect(result.win).toBe(false);
    });
    it("messageに両方のお題の言葉が入っている", () => {
        const game = gameWithCpuWolf();
        const result = vote(game, "アキ", [v("アキ", "ハル"), v("ハル", "アキ"), v("ナツ", "アキ")]);
        expect(result.message).toContain(game.wolf.word);
        expect(result.message).toContain(game.majority.word);
    });
    it("投票の中身（票・選ばれた人・ウルフ）も返す", () => {
        const result = vote(gameWithCpuWolf(), "アキ", [v("アキ", "ハル"), v("ハル", "アキ"), v("ナツ", "アキ")]);
        expect(result.votes.length).toBe(4);
        expect(result.selected).toBe("アキ");
        expect(result.wolfName).toBe("アキ");
    });
    it("同数のときは selected が undefined", () => {
        const result = vote(gameWithCpuWolf(), "アキ", [v("アキ", "ハル"), v("ハル", "アキ"), v("ナツ", "ハル")]);
        expect(result.selected).toBeUndefined();
    });
    it("いない名前で投票するとエラーになる", () => {
        expect(() => vote(gameWithCpuWolf(), "タロウ", [])).toThrow();
    });
});

describe("randomVotes", () => {
    it("CPU3人が、自分以外に1票ずつ入れる", () => {
        const votes = randomVotes(startGame());
        expect(votes.length).toBe(3);
        expect(votes.every((v) => v.voter !== v.target)).toBe(true);
    });
});

