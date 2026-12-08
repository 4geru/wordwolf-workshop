import type { Game } from "../game/types.js";

// これまでの会話を、ラウンドごとに分けて書く（1ラウンド = 人間1人 + CPU3人 の4発言）
// ラウンドの区切りがあると、AI が「前のラウンドで誰が何を言ったか」を追いやすい
export const formatHistory = (game: Game): string => {
    const perRound = game.cpus.length + 1;
    return game.history.map((s, i) => {
        const head = i % perRound === 0 ? `【ラウンド${i / perRound + 1}】\n` : "";
        return `${head}${s.name}「${s.text}」`;
    }).join("\n");
};
