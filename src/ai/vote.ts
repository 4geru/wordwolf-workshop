import { callAgent } from "./agent.js";
import { candidatesFor } from "../game/game.js";
import type { Game, Vote } from "../game/types.js";

// 名前の前後のかっこ・空白・「さん」を取り、人間を指す書き方は「あなた」にそろえる
export const normalizeName = (name: string): string => {
    const trimmed = name.replace(/[「」『』\s]/g, "").replace(/さん$/, "");
    return /^(あなた|人間)/.test(trimmed) ? "あなた" : trimmed;
};

export const generateVotes = async (game: Game, userId: string): Promise<Vote[]> => {
    const result = await callAgent({ action: "vote", game }, userId);

    if ( typeof result !== "object" || result === null ){
        throw new Error("投票がオブジェクトではありません");
    }

    const { votes } = result as { votes?: unknown };
    if(!Array.isArray(votes)){
        throw new Error("votesが配列ではありません");
    }

    return game.cpus.map((cpu) => {
        const found = votes.find((v) => (v as { voter?: unknown }).voter === cpu.name) as { target?: unknown; reason?: unknown } | undefined;

        // 投票先が「自分以外のプレイヤー」になっているかを確かめる

        // 「あなた（人間）」「「ハル」」のような書き方のゆれは、名前にそろえてから確かめる
        const target = typeof found?.target === "string" ? normalizeName(found.target) : undefined;
        if( target === undefined || !candidatesFor(game, cpu.name).includes(target)) {
            // ログで原因を追えるよう、AI が書いてきた値も出す
            throw new Error(`${cpu.name}の投票先が正しくありません: ${JSON.stringify(found ?? null)}`);
        }
        const reason = typeof found?.reason === "string" ? found.reason : "";
        return { voter: cpu.name, target, reason };
    });
};