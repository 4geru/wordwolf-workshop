import { callAgent } from "./agent.js";
import type { Topic } from "../game/types.js";


// AIの返事の中身が、本当に Topicの形になっているかを確かめる
const isTopic = (value: unknown): value is Topic => {
    if (typeof value !== "object" || value === null) {
        return false;
    }
    const v = value as { word?: unknown; hints?: unknown };
    return (
        typeof v.word === "string" &&
        v.word.length > 0 &&
        Array.isArray(v.hints) &&
        v.hints.length >= 3 &&
        v.hints.every((hint) => typeof hint === "string")
    );
};

export const generateTopicPair = async (userId: string): Promise<[Topic, Topic]> => {
    const result = await callAgent({ action: "topic" }, userId);

    if (typeof result !== "object" || result === null) {
        throw new Error("お題がオブジェクトではありません");
    }

    const { a,b } = result as { a?: unknown; b?: unknown };
    if(!isTopic(a) || !isTopic(b)) {
        throw new Error("お題の形が正しくありません");
    }
    if(a.word === b.word){
        throw new Error("2つのお題が同じ言葉です");
    }
    
    return [a,b];
};