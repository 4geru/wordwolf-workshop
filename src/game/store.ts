import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, GetCommand, PutCommand, DeleteCommand } from "@aws-sdk/lib-dynamodb";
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