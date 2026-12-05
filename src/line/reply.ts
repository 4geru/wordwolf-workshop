// LINEに送るテキストメッセージの形
export type TextMessage = {
    type: "text";
    text: string;
    sender?: { name: string };
    quickReply?: { items: unknown[] };
}

// 投票ボタン（クイックリプライ）を作る
export const voteQuickReply = (labels: string[]) => ({
    items: labels.map((label) => ({
        type: "action",
        action: { type: "postback", label: label, data: `vote=${label}`, displayText: `${label}に投票！`},
    })),
});

// 複数のメッセージをまとめて返信する（最大5件）
export const replyMessages = async (replyToken: string, messages: TextMessage[], channelAccessToken: string): Promise<void> => {
    const response = await fetch("https://api.line.me/v2/bot/message/reply", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${channelAccessToken}`,
        },
        body: JSON.stringify({ replyToken: replyToken, messages: messages }),
    });

    if( !response.ok ){
        console.error( `error: ${await response.text()}`);
    }
}


// 返信用の関数
export const replyText = async (replyToken: string, text: string, channelAccessToken: string): Promise<void> => {
    // メッセージを返信する
    await replyMessages(replyToken, [{ type: "text", text: text }], channelAccessToken );
};

export const replyTextWithQuickReply = async (
    replyToken: string,
    text: string,
    labels: string[],
    channelAccessToken: string
): Promise<void> => {
    // メッセージを返信する
    await replyMessages( replyToken, [{type: "text", text: text, quickReply: voteQuickReply(labels) }], channelAccessToken);
};

// 「入力中...」のアニメーションを出す（返信が届くと自動で消える）
export const showLoading = async (userId: string, token: string): Promise<void> => {
    const res = await fetch("https://api.line.me/v2/bot/chat/loading/start", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ chatId: userId, loadingSeconds: 20}),
    });

    if(!res.ok) {
        throw new Error(`ローディングの表示に失敗しました：${res.status}`);
    }
};
