import type { FlexMessage } from "./reply.js";
import type { VoteResult } from "../game/game.js";
import type { Game } from "../game/types.js";

// 1行ぶんのテキスト（折り返しあり）
const line = (text: string, extra: Record<string, unknown> = {}) => ({ type: "text", text, wrap: true, size: "sm", ...extra });

// 投票結果の Flex Message（カード）を作る
export const voteResultFlex = (game: Game, result: VoteResult): FlexMessage => {
    const color = result.win ? "#06C755" : "#E5484D";
    const title = result.win ? "あなたの勝ち！🎉" : "あなたの負け…";
    const selected = result.selected ? `${result.selected}が選ばれました` : "同数で、誰も選ばれませんでした";

    return {
        type: "flex",
        // 通知やトーク一覧に出る文。Flexが表示できない環境でも読める短い文にする
        altText: `投票結果：${title} ウルフは${result.wolfName}でした`,
        contents: {
            type: "bubble",
            header: {
                type: "box",
                layout: "vertical",
                backgroundColor: color,
                contents: [{ type: "text", text: title, weight: "bold", size: "xl", color: "#FFFFFF" }],
            },
            body: {
                type: "box",
                layout: "vertical",
                spacing: "sm",
                contents: [
                    line("【投票結果】", { weight: "bold" }),
                    ...result.votes.map((v) => line(`${v.voter} → ${v.target}${v.reason ? `（${v.reason}）` : ""}`)),
                    { type: "separator", margin: "md" },
                    line(selected, { margin: "md" }),
                    line(`ウルフは${result.wolfName}でした🐺`, { weight: "bold" }),
                    { type: "separator", margin: "md" },
                    line(`ウルフのお題：${game.wolf.word}`, { margin: "md" }),
                    line(`みんなのお題：${game.majority.word}`),
                ],
            },
        },
    };
};
