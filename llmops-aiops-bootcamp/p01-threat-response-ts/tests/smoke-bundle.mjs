// Smoke-test the esbuild bundle (dist/index.mjs) as Lambda would load it, against a local fake SNS endpoint.
// Usage: npm run smoke   (builds first; or: node tests/smoke-bundle.mjs [dist/index.mjs] [tests/sample-event.json])
// Nothing goes to AWS: AWS_ENDPOINT_URL_SNS points the SDK at a tiny HTTP server on this computer.
import http from "node:http";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const [bundle = "dist/index.mjs", eventFile = "tests/sample-event.json"] = process.argv.slice(2);
const received = [];
const server = http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    received.push({ headers: req.headers, body: new URLSearchParams(body) });
    res.writeHead(200, { "content-type": "text/xml" });
    res.end('<PublishResponse xmlns="http://sns.amazonaws.com/doc/2010-03-31/"><PublishResult><MessageId>m-1</MessageId></PublishResult><ResponseMetadata><RequestId>r-1</RequestId></ResponseMetadata></PublishResponse>');
  });
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
Object.assign(process.env, {
  AWS_REGION: "us-east-1", AWS_ACCESS_KEY_ID: "testing", AWS_SECRET_ACCESS_KEY: "testing",
  AWS_ENDPOINT_URL_SNS: `http://127.0.0.1:${server.address().port}`,
  SNS_TOPIC_ARN: "arn:aws:sns:us-east-1:123456789012:project_topic",
});
const { handler } = await import(pathToFileURL(bundle).href);
const result = await handler(JSON.parse(readFileSync(eventFile, "utf8")), {});
server.close();
console.log("handler returned:", JSON.stringify(result));
const p = received[0]?.body;
console.log("SNS requests received:", received.length);
if (p) {
  console.log("Action:", p.get("Action"), "| TopicArn:", p.get("TopicArn"));
  console.log("Subject:", p.get("Subject"));
  console.log("Signed:", (received[0].headers.authorization || "").startsWith("AWS4-HMAC-SHA256"));
}
process.exit(result.statusCode === 200 && received.length === 1 ? 0 : 1);
