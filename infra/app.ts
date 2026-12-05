import { App } from "aws-cdk-lib";
import { WordwolfStack } from "./stack.js";

const app = new App();
new WordwolfStack(app, "WordwolfStack", {
    env: { region: "ap-northeast-1" },
});