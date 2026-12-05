import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { generateTopicPair } from "./topic.js";
import { generateSpeeches } from "./talk.js";
import { generateVotes } from "./vote.js";

const app = new Hono();

// 死活監視
app.get("/ping", (c) => c.json({ status: "Healthy"}));

// 本体。Lambdaからの呼び出しはここに届く
app.post("/invocations", async (c) => {
    const body = await c.req.json();

    if( body.action === "topic" ){
        return c.json({ result: await generateTopicPair() })
    }

    if( body.action === "talk"){
        return c.json({ result: await generateSpeeches( body.game, body.userText )});
    }

    if( body.action === "vote" ){
        return c.json({ result: await generateVotes(body.game)});
    }

    return c.json({ error: `知らないactionです： ${body.action}`}, 400);
});

serve({ fetch: app.fetch, port: 8080 });
console.log("agent listening on 8080");