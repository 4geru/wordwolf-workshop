import { callAgent } from "./agent.js";
import type { Game, Speech } from "../game/types.js"

    
export const generateSpeeches = async (game: Game, userText: string, userId: string): Promise<Speech[]> => {
    const result = await callAgent({ action: "talk" , game, userText }, userId);

    if (typeof result !== "object" || result === null) {
        throw new Error("オブジェクトではありません");
    }

    const { speeches } = result as { speeches?: unknown };
    if(!Array.isArray(speeches)){
        throw new Error("spechesが配列ではありません");
    }

    return game.cpus.map((cpu) => {
        const found = speeches.find((s) => (s as { name?: unknown }).name === cpu.name) as {text?: unknown } | undefined;
        if (typeof found?.text !== "string" || found.text.length === 0){
            throw new Error(`${cpu.name}の発言がありません`);
        }
        // 念のため、お題の言葉が入っていたら伏せ字にする
        const topic = cpu.isWolf ? game.wolf : game.majority;
        return { name: cpu.name, text: found.text.replaceAll(topic.word, "〇〇")};
    });
};