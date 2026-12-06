# セルフワードウルフ LINE Bot（ワークショップ用）

JAWS-UG金沢 #113「LINE開発＆AWS入門 AIもあるよ！」（2026-12-12）のワークショップで作る、**一人で遊べるワードウルフ**の LINE Bot です。
あなたと AI のキャラクター3人（アキ・ハル・ナツ）の4人で遊びます。

```
LINE ──▶ AWS Lambda（Hono）──── Amazon DynamoDB（ゲームの状態）
              │
              ▼
         Amazon Bedrock AgentCore Runtime（Strands Agents）
              │  お題・CPU の発言・CPU の投票を作る
              ▼
         Amazon Bedrock（Claude Haiku 4.5）
```

## ブランチ

| ブランチ | 中身 | 使う場面 |
|---|---|---|
| `echo` | Hello エージェント ＋ オウム返しの LINE Bot | AWS入門・LINE DC入門 |
| `workshop-start` | ワードウルフ。STEP3〜5 が穴埋め（`TODO(STEP◯)`） | ワークショップ本編の開始地点 |
| `main` | 完成版 | 答え合わせ・遅れたときの合流先 |

穴が空いたままでも、ゲームは最後まで遊べます（AI の代わりに、固定のお題・ヒントの発言・ランダム投票が使われます）。STEP を埋めるたびに、その部分が AI に変わります。

## 必要なもの

- AWS アカウント（リージョンは東京 `ap-northeast-1` を使います）
- LINE アカウント（LINE Developers で Messaging API のチャネルを作ります）
- Node.js 22 以上（24 推奨）
- AWS CLI v2（`aws login` が使える新しいもの）
- Git

Docker は不要です。

## はじめに（全員）

```zsh
git clone https://github.com/kaiton0503/wordwolf-workshop.git
cd wordwolf-workshop
git switch echo
npm install
aws login --region ap-northeast-1
aws sts get-caller-identity          # 自分のアカウントが表示されれば OK
npx cdk bootstrap                    # そのアカウント・リージョンで初めて CDK を使うときだけ
```

### GitHub Codespaces で始める場合

手元に Node.js や AWS CLI を入れなくても、ブラウザだけで進められます。

1. GitHub のリポジトリ画面で「Code」→「Codespaces」→「Create codespace on echo」を押す（Node.js 24・AWS CLI 入りの環境ができ、`npm ci` まで自動で終わります）
2. ターミナルで AWS にログインする。Codespaces ではブラウザが自動で開かないので `--remote` を付け、表示された URL を開いてサインインし、出てきたコードをターミナルに貼ります

   ```zsh
   aws login --remote
   aws sts get-caller-identity
   npx cdk bootstrap                  # 初めてのときだけ
   ```

以降の手順は手元と同じです。Codespace は使い終わったら停止・削除してください（GitHub の無料枠を使います）。

## AWS入門：エージェントを AgentCore にデプロイする（`echo`）

```zsh
npm run build:agent                  # エージェントを agent-dist/ に1ファイルでまとめる
npx cdk deploy
```

まだ `.env` がないので、エージェントだけが作られます。表示された `AgentRuntimeArn` を使って呼んでみます。

```zsh
aws bedrock-agentcore invoke-agent-runtime --region ap-northeast-1 \
  --agent-runtime-arn "<表示された AgentRuntimeArn>" \
  --runtime-session-id "hello-session-00000000000000000000001" \
  --payload '{"prompt":"こんにちは"}' \
  --cli-binary-format raw-in-base64-out \
  out.json && cat out.json
```

`{"result":"…"}` が返ってくれば成功です。

## LINE DC入門：オウム返し Bot を動かす（`echo`）

1. `.env` を作り、LINE Developers のチャネルシークレットとチャネルアクセストークンを書く

   ```zsh
   cp .env.example .env
   ```

2. `src/app.ts` の `TODO(LINE)` を埋める（送られてきた文をそのまま返信する）
3. デプロイする（今度は Lambda も作られる）

   ```zsh
   npx cdk deploy
   ```

4. 表示された `WebhookUrl` を、LINE Developers の「Messaging API設定」→「Webhook URL」に登録し、「Webhookの利用」をオンにする
5. LINE で Bot に話しかけて、同じ文が返ってくれば成功

## ワークショップ本編（`workshop-start`）

```zsh
git switch workshop-start
grep -rn "TODO(STEP" src             # 埋める場所の一覧
npm run build:agent
npx cdk deploy
```

エージェントは同じ名前のまま、中身がワードウルフに置き換わります。LINE で「スタート」と送ると遊べます。
各 STEP の手順は、当日の Qiita 記事を見てください。

エージェントのコード（`src/agent/`）を変えたら、**`npm run build:agent` してから** `npx cdk deploy` してください。

## 遊び方

- 「スタート」と送るとゲーム開始。あなたのお題が届きます
- 4人のうち1人だけ、違うお題を持った「ウルフ」がいます。あなたがウルフかもしれません
- あなたが何か送るたびに、CPU 3人が話します。これを3ラウンド
- 最後にボタンで投票。ウルフに票が集まれば多数派の勝ち、逃げきったらウルフの勝ち（同数ならウルフの勝ち）

## 後片付け

使い終わったら、AWS のリソースを消してください（消さないと、少しずつ料金がかかることがあります）。

```zsh
npx cdk destroy
```

## ファイル構成（`main`）

```
src/
├── app.ts          # LINE の Webhook を受けて、ゲームを進める（Lambda で動く）
├── lambda.ts       # Lambda 用の入り口
├── local.ts        # 手元で動かす用の入り口
├── line/           # 署名検証、返信、ローディング
├── game/           # ゲームのルール（LINE に依存しない）とテスト、DynamoDB への保存
├── ai/             # Lambda 側：エージェントに頼んで、返事の形を確かめる
└── agent/          # AgentCore 側：Strands Agents でお題・発言・投票を作る
infra/              # CDK（エージェント、Lambda、DynamoDB）
```

## よくあるつまずき

- `cdk deploy` の最後に出る `Stack ARN`（`arn:aws:cloudformation:…`）は、エージェントの ARN ではありません。`Outputs` の `AgentRuntimeArn`（`arn:aws:bedrock-agentcore:…`）を使います
- エージェントのコードを変えたのに動きが変わらない → `npm run build:agent` を忘れていないか
- Bedrock で Anthropic のモデルを初めて使うアカウントは、コンソールで利用の申請（用途の入力）が必要な場合があります
- LINE から返事がない → `aws logs tail /aws/lambda/<関数名> --since 10m --region ap-northeast-1` でログを見る
