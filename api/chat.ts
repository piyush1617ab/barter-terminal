import type { IncomingMessage, ServerResponse } from "node:http";
import { llmChatMiddleware } from "../src/server/llmChatMiddleware.js";

const handler = llmChatMiddleware();

export default async function (req: IncomingMessage, res: ServerResponse) {
  if (!req.url?.startsWith("/api/chat")) {
    req.url = "/api/chat";
  }
  await handler(req, res, () => {
    res.statusCode = 404;
    res.end(JSON.stringify({ error: "Not found" }));
  });
}
