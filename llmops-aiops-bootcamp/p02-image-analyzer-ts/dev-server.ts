// Try the whole app on your own computer before deploying it.
//   npm run dev:fake   -> fake Rekognition + Bedrock answers: free, no AWS account needed
//   npm run dev        -> real Rekognition + Bedrock with your `aws configure` user (a few cents)
// Then open http://localhost:8000. POST /analyze becomes an API Gateway-style event for the handler.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import type { APIGatewayProxyEvent } from "aws-lambda";

process.env.AWS_REGION ??= "us-east-1";
const fake = process.argv.includes("--fake");

if (fake) {
  const { mockClient } = await import("aws-sdk-client-mock");
  const { RekognitionClient, DetectLabelsCommand } = await import("@aws-sdk/client-rekognition");
  const { BedrockRuntimeClient, InvokeModelCommand } = await import("@aws-sdk/client-bedrock-runtime");
  mockClient(RekognitionClient)
    .on(DetectLabelsCommand)
    .resolves({ Labels: [{ Name: "Dog" }, { Name: "Ball" }, { Name: "Grass" }] });
  const text = JSON.stringify({ outputs: [{ text: " A dog chases a ball across the grass.", stop_reason: "stop" }] });
  mockClient(BedrockRuntimeClient)
    .on(InvokeModelCommand)
    .resolves({ body: new TextEncoder().encode(text) } as never);
}

const { handler } = await import("./lambda/src/image_analyzer.ts");
const PLACEHOLDER = "const API_ENDPOINT = 'YOUR_API_GATEWAY_INVOKE_URL'";
const PORT = 8000;

createServer(async (req, res) => {
  if (req.method === "GET" && (req.url === "/" || req.url === "/index.html")) {
    const html = await readFile(new URL("./frontend/index.html", import.meta.url), "utf8");
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(html.replace(PLACEHOLDER, "const API_ENDPOINT = '/analyze'"));
    return;
  }
  if (req.method === "POST" && req.url === "/analyze") {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const body = chunks.length ? Buffer.concat(chunks).toString("utf8") : null;
    const event = { httpMethod: "POST", path: "/analyze", headers: req.headers, body } as unknown as APIGatewayProxyEvent;
    const result = await handler(event); // set a breakpoint inside handler to step through
    res.writeHead(result.statusCode, result.headers as Record<string, string>);
    res.end(result.body);
    return;
  }
  res.writeHead(404).end();
}).listen(PORT, "127.0.0.1", () => {
  console.log(`Serving on http://localhost:${PORT}  (${fake ? "FAKE AWS answers" : "REAL Rekognition + Bedrock"}); Ctrl+C to stop`);
});
