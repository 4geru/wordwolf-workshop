import { handle } from "@hono/aws-lambda";
import { app } from "./app.js"

// Lambdaから呼ばれる関数。local.tsの serve(...)のLambda版
export const handler = handle(app);