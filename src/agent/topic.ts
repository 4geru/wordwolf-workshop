import { z } from "zod";
import { Agent } from "@strands-agents/sdk";
import { model } from "./model.js";
import { pick } from "zod/mini";

const GENRES = [
    "食べ物", "飲み物", "お菓子", "動物", "乗り物", "スポーツ",
    "場所・施設", "家電", "文房具", "季節の行事", "職業", "学校",
  "趣味", "天気・自然", "楽器", "家具", "服・ファッション", "遊び",
];

const pickGenre = (): string => {
    const genre = GENRES[Math.floor(Math.random() * GENRES.length)];
    return genre ?? "食べ物";
}

// お題1つ分の形
const topicSchema = z.object({
    word: z.string().min(1, "1文字以上のお題にしてください"),
    hints: z.array(z.string()).min(3, "3つ以上のヒントを出してください"), 
});

// 候補（言葉だけ）
const candidateSchema = z.object({
    a: z.string(),
    b: z.string(),
});

// お題のペア（ aとb ）
const topicPairSchema = z.object({
    candidates: z.array(candidateSchema).length(5).describe("思いついたペアの候補5つ（言葉だけ）"),
    a: topicSchema,
    b: topicSchema,
});

const buildPrompt = (genre: string, pick: number): string => 
`ワードウルフのお題を作ります。
ジャンルは「${genre}」です。

# 手順
1. 「${genre}」のお題のペアの候補を、5つとも違う組み合わせで挙げる（candidates）
2. そのうち ${pick} 番目のペアをaとbにして、ヒントをつける

# お題のルール
- 「${genre}」の中から、似ているけれど別物の2つの言葉にする
- 片方がもう片方を含む関係は禁止（悪い例：寿司 と 握り寿司、果物 と りんご）
- 子どもから大人まで、誰でも知っている身近な言葉にする
- ありきたりな定番の組み合わせは避けて、少し意外性のあるペアにする

# ヒントのルール
- それぞれのお題に、ヒントを6個ずつ付ける
- ヒントは、そのお題を持っている人が会話の中で言いそうな、15文字以内の話し言葉にする
- ヒントに、お題の言葉そのものは入れない
- 6個のうち2〜3個は、両方のお題に当てはまる「まぎらわしいヒント」にする`   

export const generateTopicPair = async () => {
    const agent = new Agent({
        model,
        systemPrompt: "あなたはワードウルフのお題を作る係です。結果は1回だけ出力してください。",
        structuredOutputSchema: topicPairSchema,
        printer: false, 
    });
    const pick = Math.floor(Math.random() * 5) + 1; // 1~5
    const result = await agent.invoke( buildPrompt(pickGenre(), pick), {
        limits: {turns: 3, structuredOutputAttempts: 2},
    });
    const { a, b } = topicPairSchema.parse(result.structuredOutput);
    return { a,b };    
}