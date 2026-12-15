import type { IncomingMessage, ServerResponse } from "node:http";
import { yahooStocksMiddleware } from "../src/server/yahooStocksMiddleware.js";

const handler = yahooStocksMiddleware();

export default async function (req: IncomingMessage, res: ServerResponse) {
  if (!req.url?.startsWith("/api/stocks")) {
    const qs = req.url?.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
    req.url = `/api/stocks${qs}`;
  }
  await handler(req, res, () => {
    res.statusCode = 404;
    res.end(JSON.stringify({ error: "Not found" }));
  });
}
