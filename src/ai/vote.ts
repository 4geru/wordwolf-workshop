import { callAgent } from "./agent.js";
import { candidatesFor } from "../game/game.js";
import type { Game, Vote } from "../game/types.js";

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

        const target = found?.target;
        if( typeof target !== "string" || !candidatesFor(game, cpu.name).includes(target)) {
            throw new Error(`${cpu.name}の投票先が正しくありません`);
        }
        const reason = typeof found?.reason === "string" ? found.reason : "";
        return { voter: cpu.name, target, reason };
    });
};