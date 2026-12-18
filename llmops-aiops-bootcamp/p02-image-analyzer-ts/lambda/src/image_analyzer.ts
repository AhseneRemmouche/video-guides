import { RekognitionClient, DetectLabelsCommand } from "@aws-sdk/client-rekognition";
import { BedrockRuntimeClient, InvokeModelCommand } from "@aws-sdk/client-bedrock-runtime";
import type { APIGatewayProxyEvent, APIGatewayProxyResult } from "aws-lambda";

// Created once per Lambda container and reused by every request, like the Python clients.
const rekognition = new RekognitionClient({});
const bedrockRuntime = new BedrockRuntimeClient({});

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "OPTIONS,POST",
};

type MistralResponse = { outputs: { text: string; stop_reason?: string }[] };

export const handler = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
  try {
    const body = JSON.parse(event.body ?? "{}");
    const imageBase64: string | undefined = body.image;

    if (!imageBase64) {
      return {
        statusCode: 400,
        headers: corsHeaders,
        body: JSON.stringify({ error: "No image provided" }),
      };
    }

    const imageBytes = Buffer.from(imageBase64, "base64");

    const rekognitionResponse = await rekognition.send(
      new DetectLabelsCommand({
        Image: { Bytes: imageBytes },
        MaxLabels: 10,
        MinConfidence: 80,
      }),
    );

    const labels = (rekognitionResponse.Labels ?? []).map((label) => label.Name ?? "");

    if (labels.length === 0) {
      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({ labels: [], description: "No labels detected." }),
      };
    }

    const prompt =
      `Based on these labels: ${labels.join(", ")}. ` +
      `Generate ONE clear and natural English sentence describing the image.`;

    const bedrockPayload = {
      prompt,
      max_tokens: 100,
      temperature: 0.5,
      top_p: 0.9,
    };

    const bedrockResponse = await bedrockRuntime.send(
      new InvokeModelCommand({
        body: JSON.stringify(bedrockPayload),
        modelId: "mistral.mistral-small-2402-v1:0",
        contentType: "application/json",
        accept: "application/json",
      }),
    );

    const responseBody: MistralResponse = JSON.parse(new TextDecoder().decode(bedrockResponse.body));

    const description = responseBody.outputs[0].text.trim();

    return {
      statusCode: 200,
      headers: corsHeaders,
      body: JSON.stringify({ labels, description }),
    };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.log("ERROR:", message);

    return {
      statusCode: 500,
      headers: corsHeaders,
      body: JSON.stringify({ error: message }),
    };
  }
};
