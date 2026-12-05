export type Topic = {
    word: string;
    hints: string[];
}

export type Phase = "TALKING" | "VOTING"

export type Cpu = {
    name: string;
    isWolf: boolean;
}

// 1回の発言（誰が、何を言ったか）
export type Speech = {
    name: string;
    text: string;
}

export type Game = {
    phase: Phase;
    round: number;
    majority: Topic;
    wolf: Topic;
    cpus: Cpu[];
    history: Speech[];
    userIsWolf: boolean;
}

export type Vote = {
    voter: string;
    target: string;
    reason: string;
}