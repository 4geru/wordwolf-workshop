import { z } from "zod";
import { Agent } from "@strands-agents/sdk";
import { model } from "./model.js";
import type { Game } from "../game/types.js"

const SYSTEM = `あなたはワードウルフで遊んでいるCPUプレイヤー3人を演じます。`;

// 会話の形
const speechSchema = z.object({
    "name": z.string(),
    "text": z.string(),
});

const speechesSchema = z.object({
    speeches: z.array(speechSchema).length(3, "3人じゃない"),
});

const buildPrompt = (game: Game, userText: string): string => {
    // 各CPUのお題（ウルフかどうかは本人たちも知らない）
    const players = game.cpus.map((cpu) => {
        const topic = cpu.isWolf ? game.wolf : game.majority;
        return `-${cpu.name}: お題「${topic.word}」（話のネタの例: ${topic.hints.join("、")})`;
    }).join("\n");

    // これまでの会話
    const history = game.history.map((s) => `${s.name}「${s.text}」`).join("\n");

    return `ワードウルフのトーク中です。今はラウンド${game.round}／3です。
    プレイヤーは「あなた（人間）」と、CPUの${game.cpus.map((cpu) => cpu.name).join("、")}です。
    人間を含む4人のうち、1人だけ違うお題を持っています（ウルフ）。人間がウルフの可能性もあります。
    CPUたちは、自分がウルフかどうかを知りません。人間のお題も知りません。

    #CPUのお題
    ${players}
    # キャラクター
    - アキ：元気で明るい
    - ハル：おっとりしている
    - ナツ：ツッコミ役で少し皮肉っぽい

    # これまでの会話
    ${history || "（まだなし）"}

    # 今の人間の発言
    あなた「${userText}」

    # 発言のルール
    - 自分のお題について、1人1つずつ発言する
    - お題の言葉そのものは絶対に言わない。バレすぎないよう、少しぼかす
    - 人間の発言に質問があれば、自分のお題の立場で答える
    - 前に言ったことと同じ内容は言わない
    - 1人40文字以内の、くだけた話し言葉
    - 各CPUは自分のお題しか知らない。ほかのCPUのお題の言葉や、その特徴には触れない
    - お題の言葉は、漢字・ひらがな・カタカナ・英語などに言い換えても言わない
    - 人間やほかのCPUの話が、自分のお題と合わないと感じたら、それとなく疑ったり質問したりする
    - ラウンド2以降は、怪しいと思う人に軽く探りを入れる`
};

export const generateSpeeches = async ( game: Game, userText: string ) => {
    const agent = new Agent({
        model,
        systemPrompt: SYSTEM,
        structuredOutputSchema: speechesSchema,
        printer: false, 
    });
    const result = await agent.invoke( buildPrompt(game, userText), {
        limits: {turns: 3, structuredOutputAttempts: 2},
    } );
    return result.structuredOutput;  
}