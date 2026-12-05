import { z } from "zod";
import { Agent } from "@strands-agents/sdk";
import { model } from "./model.js"
import type { Game } from "../game/types.js";

const SYSTEM = `あなたはワードウルフで遊んでいるCPUプレイヤー3人を演じます。`;

// 1人分の投票（キーは英語にする。Bedrockは日本語のキーを受け付けない）
const voteSchema = z.object({
    voter: z.string().describe("投票するCPUの名前"),
    target: z.string().describe("投票先の名前。人間なら「あなた」"),
    reason: z.string().describe("20文字以内の理由"),
});

const votesSchema = z.object({
    votes: z.array(voteSchema).length(3),
});

const buildPrompt = (game: Game): string => {
    const players = game.cpus.map((cpu) => {
        const topic = cpu.isWolf ? game.wolf : game.majority;
        return `¥- ${cpu.name}: お題「${topic.word}」`;
    }).join("\n");
    const history = game.history.map((s) => `${s.name} 「${s.text}」`).join("\n");

    return `ワードウルフのトークが終わり、投票の時間です。
    プレイヤーは「あなた（人間）」と、CPUの${game.cpus.map((cpu) => cpu.name).join("、")}です。
    4人のうち1人だけ違うお題を持っています（ウルフ）。人間がウルフの可能性もあります。
    CPUたちは、自分がウルフかどうかを知りません。人間のお題も知りません。

    # CPUのお題
    ${players}

    # 会話
    ${history}

    # 投票のルール
    - 各CPUは、自分のお題と会話を比べて、いちばん怪しい人に1票入れる
    - 自分には入れない。人間に入れるときは「あなた」と書く
    - 理由は20文字以内の話し言葉。お題の言葉は書かない`
};

export const generateVotes = async ( game: Game ) => {
    const agent = new Agent({
        model,
        systemPrompt: SYSTEM,
        structuredOutputSchema: votesSchema,
        printer: false,
    });
    const result = await agent.invoke(buildPrompt(game), {
        limits: {turns: 3, structuredOutputAttempts: 2},
    });
    return result.structuredOutput;
};