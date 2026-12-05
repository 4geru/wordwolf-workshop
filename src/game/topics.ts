import type { Topic } from "./types.js";

export const topicPairs: [Topic, Topic][] = [
    [
        { word: "うどん", hints: ["つるつるしてる","だしが大事", "小麦粉だよね"]},
        { word: "そば", hints: ["だしが大事", "小麦粉だよね", "食物繊維豊富だよね", "GI値が低い"]}
    ],
    [
        { word: "車", hints: ["運転する", "車道を走る", "好きな人は好き", "4輪"]},
        { word: "自転車", hints: ["運転する", "車道を走る", "好きな人は好き", "2輪"]}
    ]
]