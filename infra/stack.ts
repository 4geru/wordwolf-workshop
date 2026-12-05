import { Stack, Duration, CfnOutput, RemovalPolicy, type StackProps } from "aws-cdk-lib";
import { Runtime, Architecture, FunctionUrlAuthType } from "aws-cdk-lib/aws-lambda";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";
import { PolicyStatement } from "aws-cdk-lib/aws-iam";
import type { Construct } from "constructs";
import { Table, AttributeType, BillingMode } from "aws-cdk-lib/aws-dynamodb"
import * as agentcore from "aws-cdk-lib/aws-bedrockagentcore";

export class WordwolfStack extends Stack {
    constructor(scope: Construct, id: string, props?: StackProps){
        super(scope, id, props);

        // .envからLINEの鍵を読む（app.tsと同じチェック）
        const channelSecret = process.env.LINE_CHANNEL_SECRET;
        const channelAccessToken = process.env.LINE_CHANNEL_ACCESS_TOKEN;
        if(!channelSecret || !channelAccessToken){
            throw new Error("LINEの鍵が.envに設定されていません");
        }

        // ゲームの状態を保存するテーブル（ユーザーごとに1件）
        const table = new Table(this, "GamesTable", {
            partitionKey: { name: "userId", type: AttributeType.STRING },
            billingMode: BillingMode.PAY_PER_REQUEST,
            timeToLiveAttribute: "expiresAt",
            removalPolicy: RemovalPolicy.DESTROY,
        });

        // Strandsのエージェント（agent-dist/ をzipにしてAgentCoreで動かす）
        const agent = new agentcore.Runtime(this, "AgentRuntime",{
            runtimeName: "wordwolf_agent",
            agentRuntimeArtifact: agentcore.AgentRuntimeArtifact.fromCodeAsset({
                path: "agent-dist/",
                runtime: agentcore.AgentCoreRuntime.NODE_22,
                entrypoint: ["app.js"],
            }),

        });

        // AgentCore Runtime からBedrockを呼ぶためのポリシー
        agent.addToRolePolicy(
            new PolicyStatement({
                actions: ["bedrock:InvokeModel", "bedrock:InvokeModelWithResponseStream"],
                resources: ["*"],
            }),
        );

        // ARNを出力
        new CfnOutput(this, "AgentRuntimeArn", { value: agent.agentRuntimeArn});

        // Lambda関数（src/lambda.tsをesbuildで1ファイルにまとめてアップロードする）
        const fn = new NodejsFunction(this, "WebhookFunction", {
            entry: "src/lambda.ts",
            handler: "handler",
            runtime: Runtime.NODEJS_24_X,
            architecture: Architecture.ARM_64,
            memorySize: 512,
            timeout: Duration.seconds(30), // Bedrockの応答を待てるように長めにする
            environment: {
                LINE_CHANNEL_SECRET: channelSecret,
                LINE_CHANNEL_ACCESS_TOKEN: channelAccessToken,
                GAMES_TABLE_NAME: table.tableName,
                AGENT_RUNTIME_ARN: agent.agentRuntimeArn,
            },
        });

        // Bedrockを呼ぶためのポリシー
        fn.addToRolePolicy(
            new PolicyStatement({
                actions: ["bedrock:InvokeModel"],
                resources: ["*"],
            }),
        );

        // Lambdaにテーブルの読み書きを許可する
        table.grantReadWriteData(fn);

        // Lambdaにエージェントの呼び出しを許可する
        agent.grantInvokeRuntime(fn);

        // Function URLをつける
        const url = fn.addFunctionUrl({ authType: FunctionUrlAuthType.NONE });

        // デプロイ後に、LINEに登録するURLを表示する
        new CfnOutput(this, "WebhookUrl", { value: `${url.url}webhook` });
    }
}