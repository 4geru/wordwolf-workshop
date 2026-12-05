import { BedrockAgentCoreClient, InvokeAgentRuntimeCommand } from "@aws-sdk/client-bedrock-agentcore";

// クライアントは関数の外で1回だけ作る（Lambdaでは、次の呼び出しでも使いまわされる）
const client = new BedrockAgentCoreClient({ region: "ap-northeast-1"});

// エージェント呼び出し
export const callAgent = async (payload: object, sessionId: string): Promise<unknown> => {
    const agentRuntimeArn = process.env.AGENT_RUNTIME_ARN
    if (!agentRuntimeArn){
        throw new Error("エージェントARNが取得できません");
    }
    
    const response = await client.send(
        new InvokeAgentRuntimeCommand({
            agentRuntimeArn: agentRuntimeArn,
            runtimeSessionId: sessionId,
            payload: JSON.stringify( payload ),
        }),
        { abortSignal: AbortSignal.timeout(20_000) },   // 20秒で締める
    );

    // 返事を文字列にする
    const text = await response.response?.transformToString();
    if (!text) {
        throw new Error("エージェントから返事がありませんでした");
    }

    // textは'{"result": "..."}'という文字列。 JSON.parseでオブジェクトにしてresultを返す
    return JSON.parse(text).result;
}