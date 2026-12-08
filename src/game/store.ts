import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, GetCommand, PutCommand, DeleteCommand } from "@aws-sdk/lib-dynamodb";
import { ConditionalCheckFailedException } from "@aws-sdk/client-dynamodb";
import type { Game } from "./types.js";

const tableName = process.env.GAMES_TABLE_NAME;
if(!tableName) {
    throw new Error("GAMES_TABLE_NAMEが設定されていません");
}

// DocumentClientを使うと、JavaScriptのオブジェクトをそのまま保存できる
const client = DynamoDBDocumentClient.from(new DynamoDBClient({ region: "ap-northeast-1" }));

// 1時間放置されたゲームは、TTLで自動的に消える
const TTL_SECONDS = 60 * 60;

export const getGame = async(userId: string): Promise<Game | undefined> => {
    const result = await client.send(new GetCommand({
        TableName: tableName,
        Key: {userId },
    }));
    return result.Item?.game as Game | undefined;
}

export const saveGame = async (userId: string, game: Game): Promise<void> => {
    await client.send(new PutCommand({
        TableName: tableName,
        Item: {
            userId,
            game,
            expiresAt: Math.floor(Date.now() / 1000 ) + TTL_SECONDS,
        },
    }));
};

export const deleteGame = async (userId: string): Promise<void> => {
    await client.send(new DeleteCommand({
        TableName: tableName,
        Key: { userId },
    }));
};

// 「条件を満たすときだけ」書き込む系の関数で、条件に合わなかった（＝別の処理が先に進めた）ことを見分ける
const isConditionFailed = (error: unknown): boolean => error instanceof ConditionalCheckFailedException;

// ラウンドが進んでいなければ保存する（連投で同じラウンドを2回進めないため）
// 保存できたら true。すでに別の処理が進めていたら false
export const saveGameIfRound = async (userId: string, game: Game, expectedRound: number, expectedPhase: Game["phase"]): Promise<boolean> => {
    try {
        await client.send(new PutCommand({
            TableName: tableName,
            Item: {
                userId,
                game,
                expiresAt: Math.floor(Date.now() / 1000) + TTL_SECONDS,
            },
            // 今保存されているゲームが、読み込んだときと同じラウンド・フェーズのときだけ
            ConditionExpression: "#game.#round = :round AND #game.#phase = :phase",
            ExpressionAttributeNames: { "#game": "game", "#round": "round", "#phase": "phase" },
            ExpressionAttributeValues: { ":round": expectedRound, ":phase": expectedPhase },
        }));
        return true;
    } catch (error) {
        if (isConditionFailed(error)) {
            return false;
        }
        throw error;
    }
};

// 投票中のときだけ削除する（投票ボタンの連打で、結果を2回返さないため）
export const deleteGameIfVoting = async (userId: string): Promise<boolean> => {
    try {
        await client.send(new DeleteCommand({
            TableName: tableName,
            Key: { userId },
            ConditionExpression: "#game.#phase = :phase",
            ExpressionAttributeNames: { "#game": "game", "#phase": "phase" },
            ExpressionAttributeValues: { ":phase": "VOTING" },
        }));
        return true;
    } catch (error) {
        if (isConditionFailed(error)) {
            return false;
        }
        throw error;
    }
};

// webhookEventId を「まだ無いときだけ」書き込む。初めてのイベントなら true、処理済みなら false
// ゲームと同じテーブルに、キーを `event#<id>` にして置く（TTLで1時間後に消える）
export const markEventHandled = async (eventId: string): Promise<boolean> => {
    try {
        await client.send(new PutCommand({
            TableName: tableName,
            Item: {
                userId: `event#${eventId}`,
                expiresAt: Math.floor(Date.now() / 1000) + TTL_SECONDS,
            },
            ConditionExpression: "attribute_not_exists(userId)",
        }));
        return true;
    } catch (error) {
        if (isConditionFailed(error)) {
            return false;
        }
        throw error;
    }
};
