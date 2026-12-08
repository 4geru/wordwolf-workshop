import { z } from "zod";
import { Agent } from "@strands-agents/sdk";
import { model } from "./model.js"
import type { Game } from "../game/types.js";
import { formatHistory } from "./history.js";

const SYSTEM = `あなたはワードウルフで遊んでいるCPUプレイヤー3人を演じます。`;

// 投票の形（キーは英語にする。Bedrockは日本語のキーを受け付けない）
// 投票先はプレイヤーの名前から選ばせる（enum）。「人間」「あなた（人間）」などの書きまちがいを防ぐ
const buildVotesSchema = (game: Game) => {
    const names = ["あなた", ...game.cpus.map((cpu) => cpu.name)] as [string, ...string[]];
    const voteSchema = z.object({
        voter: z.string().describe("投票するCPUの名前"),
        evidence: z.string().describe("40文字以内。怪しいと思った発言を、誰が・何と言ったか具体的に。自分がウルフかもと思ったらそのことも"),
        target: z.enum(names).describe("投票先の名前。人間なら「あなた」"),
        reason: z.string().describe("20文字以内の理由。evidence をもとに、相手の発言の中身にふれる"),
    });
    return z.object({
        votes: z.array(voteSchema).length(3)
            // 自分に入れていたら作り直させる（Strands が structuredOutputAttempts の回数までやり直す）
            .refine((votes) => votes.every((v) => v.voter !== v.target), "自分には投票できません"),
    });
};

const buildPrompt = (game: Game): string => {
    const players = game.cpus.map((cpu) => {
        const topic = cpu.isWolf ? game.wolf : game.majority;
        return `- ${cpu.name}: お題「${topic.word}」`;
    }).join("\n");

    return `ワードウルフのトークが終わり、投票の時間です。
プレイヤーは「あなた（人間）」と、CPUの${game.cpus.map((cpu) => cpu.name).join("、")}です。
4人のうち1人だけ違うお題を持っています（ウルフ）。人間がウルフの可能性もあります。
CPUたちは、自分がウルフかどうかを知りません。人間のお題も知りません。

# CPUのお題
${players}

# 会話
${formatHistory(game)}

# 手順（CPUごとに）
1. 自分のお題だけを知っているつもりで会話を読み、自分のお題と合わない発言を探して evidence に書く
2. 合わない発言がいちばん多い人を target にする
3. ほかの多くの人と自分の話がかみ合っていなかったなら、自分がウルフかもしれないと考える。そのときは、自分から目をそらせそうな人に入れる

# 投票のルール
- 自分には入れない。人間に入れるときは「あなた」と書く
- 3人がそれぞれ自分の evidence で決める。ほかのCPUに合わせて入れない
- 理由は20文字以内の話し言葉で、相手が言ったことにふれる（例の形：「〜って言ってたのが合わない」）
- 「なんとなく」「怪しいから」のような、中身のない理由にしない
- 理由にお題の言葉は書かない`
};

export const generateVotes = async ( game: Game ) => {
    const votesSchema = buildVotesSchema(game);
    const agent = new Agent({
        model,
        systemPrompt: SYSTEM,
        structuredOutputSchema: votesSchema,
        printer: false,
    });
    const result = await agent.invoke(buildPrompt(game), {
        limits: {turns: 3, structuredOutputAttempts: 2},
    });
    // 返すのは voter・target・reason だけ（evidence は考えるためのメモ）
    const { votes } = votesSchema.parse(result.structuredOutput);
    return { votes: votes.map(({ voter, target, reason }) => ({ voter, target, reason })) };
};