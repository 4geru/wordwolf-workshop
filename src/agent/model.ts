import { BedrockModel } from "@strands-agents/sdk";

export const model = new BedrockModel({
    modelId: "jp.anthropic.claude-haiku-4-5-20251001-v1:0",
    region: "ap-northeast-1",
    maxTokens: 2000,
    temperature: 1,
});