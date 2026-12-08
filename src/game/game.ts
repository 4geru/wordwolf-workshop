import type { Game, Topic, Speech, Vote } from "./types.js";
import { topicPairs } from "./topics.js";

// 固定のお題からランダムに1つ選ぶ（AIが失敗した時の予備
const pickFixedPair = (): [Topic, Topic] => {
    const index = Math.floor(Math.random() * topicPairs.length);
    const topic = topicPairs[index];
    if( !topic ){
        throw new Error("お題が見つかりません");
    }
    return topic;
}

export const startGame = (topic: [Topic, Topic] = pickFixedPair()): Game => {
    // コイントス: true か false が半々で出る
    const swap = Math.random() < 0.5;

    // swapがtrueなら入れ替える
    const majority = swap ? topic[1] : topic[0];
    const wolf = swap ? topic[0] : topic[1];

    // 誰がウルフかを決める
    const wolfIndex = Math.floor(Math.random() * 4);
    // CPUを作成
    const cpus = ["アキ", "ハル", "ナツ"].map((name, i) => ({ name, isWolf: i === wolfIndex}));

    return {
        phase: "TALKING",
        round: 1,
        majority: majority,
        wolf: wolf,
        cpus: cpus,
        history: [],
        userIsWolf: wolfIndex === 3,
    };
};

// ヒントをランダムに一つ選択する関数
const pickHint = ( hints: string[] ): string => {

    const hintIndex = Math.floor(Math.random() * hints.length);
    const hint = hints[hintIndex];
    // undefinedのチェック
    if( !hint ){
        throw new Error("ヒントが見つかりません");
    }
    return hint;
};

// AIが使えない時の予備: ヒントからCPU3人の発言を作る
export const hintSpeeches = (game: Game): Speech[] =>
    game.cpus.map((cpu) => ({
        name: cpu.name,
        text: pickHint(cpu.isWolf ? game.wolf.hints : game.majority.hints),
    }))

export const talk = (game: Game, userText: string, speeches: Speech[] = hintSpeeches(game)): { game: Game; speeches: Speech[] } => {
    // これまでの履歴に、ユーザーの発言とCPUの発言を足す
    const history = [...game.history, { name: "あなた", text: userText }, ...speeches];

    if (game.round === 3){
        return { game: { ...game, history, phase: "VOTING" }, speeches };
    }
    return { game: { ...game, history, round: game.round + 1 }, speeches };

}

// 投票できる相手（自分以外の全員。人間は「あなた」）
export const candidatesFor = (game: Game, voter: string): string[] => ["あなた", ...game.cpus.map((cpu) => cpu.name)].filter((name) => name !== voter);

// AIが使えない時の予備: CPUは自分以外からランダムに投票する
export const randomVotes = (game: Game): Vote[] => game.cpus.map((cpu) => {
    const candidates = candidatesFor(game, cpu.name);
    const target = candidates[Math.floor(Math.random() * candidates.length)] ?? "あなた";
    return { voter: cpu.name, target, reason: "なんとなく"};
});

// 投票の結果（Flexカードなどで見せるため、文章だけでなく中身も返す）
export type VoteResult = {
    win: boolean;
    message: string;
    votes: Vote[];
    // 1人に決まったときだけ名前が入る（同数なら undefined）
    selected: string | undefined;
    wolfName: string;
};

export const vote = (game: Game, userTarget: string, cpuVotes: Vote[]): VoteResult => {
    if (!candidatesFor(game, "あなた").includes(userTarget)) {
        throw new Error("そんな名前の人はいません！");
    }
    const votes: Vote[] = [{ voter: "あなた", target: userTarget, reason: "" }, ...cpuVotes];

    // 名前ごとに票を数える
    const counts = new Map<string, number>();
    for (const v of votes) {
        counts.set(v.target, (counts.get(v.target) ?? 0) + 1);
    }
    const max = Math.max(...counts.values());
    const top = [...counts.keys()].filter((name) => counts.get(name) === max);

    const wolfName = game.userIsWolf ? "あなた" : (game.cpus.find((cpu) => cpu.isWolf)?.name ?? "");
    // 1人に決まって、それがウルフなら多数派の勝ち。同数ならウルフの勝ち
    const caught = top.length === 1 && top[0] === wolfName;
    const win = game.userIsWolf ? !caught : caught;

    const voteLines = votes.map((v) => `${v.voter} → ${v.target}${v.reason ? `（${v.reason}）` : ""}`).join("\n");
    const selectedText = top.length === 1 ? `${top[0]}が選ばれました` : "同数で、誰も選ばれませんでした";
    const message = `【投票結果】\n${voteLines}\n\n${selectedText}\nウルフは${wolfName}でした🐺\n\n${win ? "あなたの勝ち！🎉" : "あなたの負け…"}\n\nウルフのお題：${game.wolf.word}\nみんなのお題：${game.majority.word}`;

    return { win, message, votes, selected: top.length === 1 ? top[0] : undefined, wolfName };
};