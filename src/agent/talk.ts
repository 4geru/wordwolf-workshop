import { z } from "zod";
import { Agent } from "@strands-agents/sdk";
import { model } from "./model.js";
import type { Game } from "../game/types.js";
import { formatHistory } from "./history.js";

const SYSTEM = `あなたはワードウルフで遊んでいるCPUプレイヤー3人を演じます。3人はそれぞれ別の人で、話す観点も口ぐせも違います。`;

// キャラクター（口調と、お題を見る観点を分けておくと、3人の発言がかぶりにくい）
const CHARACTERS: Record<string, string> = {
    アキ: "元気で明るい。「〜だよね！」と言い切る。自分の体験や思い出（いつ・どこで・誰と）から話す",
    ハル: "おっとりしている。「〜かなぁ」とやわらかい。使う場面や季節、気持ち（うれしい・ほっとする）から話す",
    ナツ: "ツッコミ役で少し皮肉っぽい。値段・大きさ・手間など具体的な数字や比較で話し、人の発言のおかしな所を突く",
};

// 会話の形。text の前に「考えたこと」を書かせて、考えてから話すようにする
const speechSchema = z.object({
    name: z.string(),
    read: z.string().describe("40文字以内。ここまでの会話で、自分のお題と合わない発言は誰のどの部分か。自分がウルフかもしれないか"),
    angle: z.string().describe("15文字以内。今回話す観点。usedAngles にも、ほかの2人とも重ならないもの"),
    text: z.string().describe("40文字以内の発言"),
});

const speechesSchema = z.object({
    usedAngles: z.array(z.string()).describe("これまでの会話で出た観点やネタを、短い言葉で全部"),
    speeches: z.array(speechSchema).length(3, "3人じゃない"),
});

const buildPrompt = (game: Game, userText: string): string => {
    // 各CPUのお題と、キャラクター（ウルフかどうかは本人たちも知らない）
    const players = game.cpus.map((cpu) => {
        const topic = cpu.isWolf ? game.wolf : game.majority;
        return `- ${cpu.name}: お題「${topic.word}」／${CHARACTERS[cpu.name] ?? "ふつうの話し方"}`;
    }).join("\n");

    return `ワードウルフのトーク中です。今はラウンド${game.round}／3です。
プレイヤーは「あなた（人間）」と、CPUの${game.cpus.map((cpu) => cpu.name).join("、")}です。
人間を含む4人のうち、1人だけ違うお題を持っています（ウルフ）。人間がウルフの可能性もあります。
CPUたちは、自分がウルフかどうかを知りません。人間のお題も知りません。

# CPUのお題とキャラクター
${players}

# これまでの会話
${formatHistory(game) || "（まだなし）"}

# 今の人間の発言
あなた「${userText}」

# 手順
1. これまでの会話で出た観点・ネタを usedAngles に書き出す
2. CPUごとに、自分のお題だけを知っているつもりで会話を読み直し、read に書く
   - 自分の話と合わない発言があれば、誰のどの言葉かを具体的に
   - 自分以外の多くの人と話がかみ合わないなら「自分がウルフかも」と考える
3. CPUごとに、キャラクターの観点から、まだ出ていない観点を angle に決める（3人で別々に）
4. angle にそって text を書く

# 発言のルール
- 1人40文字以内の、くだけた話し言葉。キャラクターの口調で話す
- お題の言葉そのものは絶対に言わない（漢字・ひらがな・カタカナ・英語に言い換えても言わない）。バレすぎないよう、少しぼかす
- 各CPUは自分のお題しか知らない。ほかのCPUのお題の言葉や、その特徴には触れない
- 人間の発言に質問があれば、少なくとも1人は、自分のお題の立場ではっきり答える
- 自分やほかの人が前に言った内容・言い回しは繰り返さない。3人の書き出しと語尾もそろえない
- 「なんとなく」「〜な気がする」「わかる〜」のような、中身のない言い方で済ませない
- ラウンド1は、自分の観点からお題の特徴を1つ話す
- ラウンド2以降は、read で合わないと感じた人がいれば、その人の言葉を引いて「〜って言ってたけど、〇〇なの？」と具体的に聞く
- 自分がウルフかもと思ったCPUは、みんなの話に合わせて、どちらのお題にも当てはまりそうなことを言ってまぎれる`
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
    // 返すのは名前と発言だけ（read・angle は考えるためのメモなので、LINE には出さない）
    const { speeches } = speechesSchema.parse(result.structuredOutput);
    return { speeches: speeches.map(({ name, text }) => ({ name, text })) };
}