// Run the TypeScript Lambda locally with fake AWS answers (no AWS account, no cost).
//   npm test
// aws-sdk-client-mock replaces the network for every RekognitionClient and BedrockRuntimeClient.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { mockClient } from "aws-sdk-client-mock";
import { RekognitionClient, DetectLabelsCommand } from "@aws-sdk/client-rekognition";
import { BedrockRuntimeClient, InvokeModelCommand } from "@aws-sdk/client-bedrock-runtime";
import type { APIGatewayProxyEvent } from "aws-lambda";

process.env.AWS_REGION ??= "us-east-1"; // the clients need a region; Lambda sets AWS_REGION for you
const { handler } = await import("../lambda/src/image_analyzer.ts");

const rek = mockClient(RekognitionClient);
const bedrock = mockClient(BedrockRuntimeClient);
beforeEach(() => {
  rek.reset();
  bedrock.reset();
});

const FAKE_IMAGE = Buffer.from("fake image bytes");
const event = (body: string | null) => ({ httpMethod: "POST", path: "/analyze", body }) as APIGatewayProxyEvent;
const mistral = (text: string) =>
  new TextEncoder().encode(JSON.stringify({ outputs: [{ text, stop_reason: "stop" }] }));

test("1. happy path: labels -> sentence", async () => {
  rek.on(DetectLabelsCommand).resolves({ Labels: [{ Name: "Dog" }, { Name: "Ball" }, { Name: "Grass" }] });
  bedrock.on(InvokeModelCommand).resolves({ body: mistral(" A dog is playing with a ball on the grass.\n") } as never);
  const r = await handler(event(JSON.stringify({ image: FAKE_IMAGE.toString("base64") })));
  console.log(r.statusCode, r.body);
  assert.equal(r.statusCode, 200);
  assert.deepEqual(JSON.parse(r.body), {
    labels: ["Dog", "Ball", "Grass"],
    description: "A dog is playing with a ball on the grass.",
  });
  const rekInput = rek.commandCalls(DetectLabelsCommand)[0].args[0].input;
  assert.deepEqual(Buffer.from(rekInput.Image!.Bytes!), FAKE_IMAGE);
  assert.equal(rekInput.MinConfidence, 80);
  const brInput = bedrock.commandCalls(InvokeModelCommand)[0].args[0].input;
  assert.equal(brInput.modelId, "mistral.mistral-small-2402-v1:0");
  assert.match(JSON.parse(brInput.body as string).prompt, /^Based on these labels: Dog, Ball, Grass\./);
});

test("2. no image in the body -> 400", async () => {
  const r = await handler(event("{}"));
  assert.equal(r.statusCode, 400);
  assert.equal(rek.calls().length, 0);
});

test("3. nothing above 80% confidence -> 200, Bedrock not called", async () => {
  rek.on(DetectLabelsCommand).resolves({ Labels: [] });
  const r = await handler(event(JSON.stringify({ image: FAKE_IMAGE.toString("base64") })));
  assert.equal(r.statusCode, 200);
  assert.deepEqual(JSON.parse(r.body), { labels: [], description: "No labels detected." });
  assert.equal(bedrock.calls().length, 0);
});

test("4. Bedrock refuses -> 500 with the AWS message", async () => {
  rek.on(DetectLabelsCommand).resolves({ Labels: [{ Name: "Lion" }] });
  const denied = Object.assign(new Error("You don't have access to the model with the specified model ID."), {
    name: "AccessDeniedException",
  });
  bedrock.on(InvokeModelCommand).rejects(denied);
  const r = await handler(event(JSON.stringify({ image: FAKE_IMAGE.toString("base64") })));
  console.log(r.statusCode, r.body);
  assert.equal(r.statusCode, 500);
  assert.match(JSON.parse(r.body).error, /don't have access/);
});

test("5. body: null -> 400 here (the Python version answers 500)", async () => {
  const r = await handler(event(null));
  assert.equal(r.statusCode, 400);
});
