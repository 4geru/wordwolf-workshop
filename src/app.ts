import { Hono } from "hono";
import { verifySignature } from "./line/signature.js";
import { replyText, replyTextWithQuickReply, replyMessages, voteQuickReply, startQuickReply, showLoading } from "./line/reply.js";
import type { TextMessage, LineMessage } from "./line/reply.js";
import { iconUrlFor } from "./line/icons.js";
import { voteResultFlex } from "./line/flex.js";
import { startGame, talk, vote, randomVotes } from "./game/game.js";
import type { Topic, Speech, Vote } from "./game/types.js";
import { generateTopicPair } from "./ai/topic.js";
import { generateSpeeches } from "./ai/talk.js";
import { generateVotes } from "./ai/vote.js";
import { getGame, saveGame, saveGameIfRound, deleteGameIfVoting, markEventHandled } from "./game/store.js";

// 環境変数の読み込み
const channelSecret = process.env.LINE_CHANNEL_SECRET;
if (!channelSecret){
    throw new Error("LINE_CHANNEL_SECRET が設定されていません");
}
const channelAccessToken = process.env.LINE_CHANNEL_ACCESS_TOKEN;
if ( !channelAccessToken ){
    throw new Error("LINE_CHANNEL_ACCESS_TOKEN が設定されていません");
}

// 遊び方の案内（友だち追加のときと、ゲーム中でないときに使う）
const guideText = "ひとりワードウルフへようこそ！🐺\n\nあなたとCPU3人の4人のうち1人だけ、違うお題を持った「ウルフ」がいます。あなたがウルフかもしれません。\n3回のトークのあと、全員で投票します。\nウルフを見つけたら多数派の勝ち、逃げきたらウルフの勝ちです。\n\n下のボタンか「スタート」と送ると、ゲームが始まります。";

export const app = new Hono();

app.post("/webhook", async (c) => {
    const body = await c.req.text();

    // ヘッダーに付加された署名を取得
    const xLineSignature = c.req.header("x-line-signature");
    
    // 署名を検証
    if( !verifySignature(body, xLineSignature, channelSecret)){
        return c.text("Unauthorized", 401);
    }

    const json_body = JSON.parse(body);
    console.log(JSON.stringify(json_body, null, 2));

    //eventsを1件ずつ取り出して処理する
    for (const event of json_body.events ){
        // 同じイベントが再送されても2回処理しない（webhookEventId は再送でも同じ値）
        if (event.webhookEventId && !(await markEventHandled(event.webhookEventId))) {
            console.log("処理済みのイベントなので、とばします", event.webhookEventId);
            continue;
        }

        // 友だち追加（ブロック解除も）されたら、遊び方と「スタート」ボタンを返す
        if ( event.type === "follow" ){
            await replyMessages(event.replyToken, [{ type: "text", text: guideText, quickReply: startQuickReply() }], channelAccessToken);
        }

        // テキスト以外（スタンプ・画像など）には、文字で送ってもらうよう案内する
        if ( event.type === "message" && event.message.type !== "text" ){
            await replyText( event.replyToken, "ごめんね、文字で送ってね🙏", channelAccessToken);
        }

        // テキストメッセージだけを対象にする
        if ( event.type === "message" && event.message.type === "text" ){
            // userId1を取得
            const userId = event.source.userId;

            const game = await getGame(userId);

            // テキストがスタートならゲームスタート
            if( event.message.text === "スタート"){
                // AIでお題を作る。失敗したらundefinedのまま → 固定のお題になる
                let pair: [Topic, Topic] | undefined;
                await showLoading(userId, channelAccessToken).catch((error) => console.error(error));
                try{
                    pair = await generateTopicPair(userId);
                } catch (error){
                    console.error("お題の生成に失敗しました。固定のお題を使います", error);
                }
                const newGame = startGame(pair);

                await saveGame(userId, newGame);
                const cpusName = newGame.cpus.map((cpu) => cpu.name).join("、")
                const userTopic = newGame.userIsWolf ? newGame.wolf : newGame.majority;
                const message = `ゲームスタート！\nあなたのお題は「${userTopic.word}」です。\n\nあなたと${cpusName}の4人の中に、1人だけ違うお題の人（ウルフ）がいます。\nあなた自身がウルフかもしれません。\nまずはあなたから、お題の特徴を言ってみましょう。`
                await replyText( event.replyToken, message, channelAccessToken);
            }
            else if(game && game.phase === "TALKING"){
                // AIでCPUの発言を作る。失敗したらundefined → ヒントから作る
                let speeches: Speech[] | undefined;
                await showLoading(userId, channelAccessToken).catch((error) => console.error(error));
                try {
                    speeches = await generateSpeeches(game, event.message.text, userId);
                } catch (error){
                    console.error("発言の生成に失敗しました。ヒントを使います", error);
                }
                const result = talk(game, event.message.text, speeches);
                // 読み込んだときと同じラウンドのときだけ保存する。連投で先に進められていたら返信しない
                const saved = await saveGameIfRound(userId, result.game, game.round, game.phase);
                if (!saved){
                    console.log("ラウンドがすでに進んでいるので、この発言はとばします");
                    continue;
                }

                // CPUごとに別のメッセージにして、senderで名前をつける
                const messages: TextMessage[] = result.speeches.map((s) => ({
                    type: "text",
                    text: s.text,
                    sender: { name: s.name, iconUrl: iconUrlFor(s.name) },
                }));

                // 最初のCPUの発言で、あなたの発言を引用する（quoteToken は届いたメッセージに付いている）
                const first = messages[0];
                if (first){
                    first.quoteToken = event.message.quoteToken;
                }

                if (result.game.phase === "VOTING"){
                    messages.push({
                        type: "text",
                        text: "トーク終了！ウルフだと思う人に投票してね",
                        quickReply: voteQuickReply(game.cpus.map((cpu) => cpu.name)),
                    });
                }
                await replyMessages(event.replyToken, messages, channelAccessToken);
            }
            else if(game && game.phase === "VOTING"){
                const labels = game.cpus.map((cpu) => cpu.name);
                const message = "ボタンでウルフだと思う人を選んでね";
                await replyTextWithQuickReply( event.replyToken, message, labels, channelAccessToken );
            }
            else{
                // ゲームをしていないとき、遊び方を案内
                await replyMessages( event.replyToken, [{ type: "text", text: guideText, quickReply: startQuickReply() }], channelAccessToken);
            }
        }
        if( event.type === "postback" ){
            const userId = event.source.userId;
            const game = await getGame(userId);

            // ①dataから名前を取り出す
            const params = new URLSearchParams(event.postback.data);
            const name = params.get("vote");

            // ②投票できる状態か、全部確かめる
            if( game && game.phase === "VOTING" && name && game.cpus.some((cpu) => cpu.name === name)) {
                // CPUの投票をAIで決める。失敗したらランダム
                let cpuVotes: Vote[];
                await showLoading(userId, channelAccessToken).catch((error) => console.error(error));
                try {
                    cpuVotes = await generateVotes(game, userId);
                } catch (error) {
                    console.error("投票の生成に失敗しました。ランダムに投票します", error);
                    cpuVotes = randomVotes(game);
                }
                const result = vote(game, name, cpuVotes);
                // 投票中のときだけ消す。ボタンの連打で結果を2回返さない
                const deleted = await deleteGameIfVoting(userId);
                if (!deleted){
                    console.log("投票はすでに終わっているので、とばします");
                    continue;
                }
                // 結果はカード（Flex）で見せる。もう一度遊ぶ案内は「スタート」ボタン付きの文で添える
                const resultMessages: LineMessage[] = [
                    voteResultFlex(game, result),
                    { type: "text", text: "もう一度遊ぶなら「スタート」と送ってね", quickReply: startQuickReply() },
                ];
                await replyMessages( event.replyToken, resultMessages, channelAccessToken );
            }
        }
    }

    return c.text("OK", 200);
});