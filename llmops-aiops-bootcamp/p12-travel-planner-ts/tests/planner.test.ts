// Offline tests with node:test and a fake chat model.   npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { FakeListChatModel } from "@langchain/core/utils/testing";
import { itineraryPrompt, setLlm } from "../src/chains/itineraryChain.js";
import { TravelPlanner } from "../src/core/planner.js";
import { CustomException } from "../src/utils/customException.js";
import { LOG_FILE } from "../src/utils/logger.js";
import { makeServer } from "../src/server.js";

test("prompt is filled with city and interests", async () => {
  const msgs = await itineraryPrompt.formatMessages({ city: "Goa", interests: "beach, food" });
  assert.deepEqual(msgs.map((m) => m.getType()), ["system", "human"]);
  assert.match(String(msgs[0].content), /for Goa based on user's interest : beach, food\./);
});

test("planner end to end with a fake model", async () => {
  setLlm(new FakeListChatModel({ responses: ["- 9:00 Red Fort"] }));
  const p = new TravelPlanner();
  p.setCity("Delhi");
  p.setInterests(" Red Fort ,Lotus Temple ");
  assert.equal(await p.createItinerary(), "- 9:00 Red Fort");
  assert.deepEqual(p.interests, ["Red Fort", "Lotus Temple"]);
  assert.deepEqual(p.messages.map((m) => m.getType()), ["human", "human", "ai"]);
});

test("a model error becomes a CustomException", async () => {
  const broken = new FakeListChatModel({ responses: ["x"] });
  broken.invoke = async () => { throw new Error("401 invalid api key"); };
  setLlm(broken);
  const p = new TravelPlanner();
  p.setCity("Delhi");
  p.setInterests("food");
  await assert.rejects(p.createItinerary(), (e: unknown) =>
    e instanceof CustomException && /^Failed to create itineary \| Error: 401 invalid api key \| at /.test(e.message));
});

test("log lines use the Python format", () => {
  new TravelPlanner();
  const last = readFileSync(LOG_FILE, "utf8").trim().split("\n").at(-1) ?? "";
  assert.match(last, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2},\d{3} - INFO - Intilaized TravelPlanner instance$/);
});

test("web server: page, warning and itinerary", async () => {
  setLlm(new FakeListChatModel({ responses: ["- Beach walk"] }));
  const server = makeServer().listen(0);
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    assert.match(await (await fetch(base + "/")).text(), /AI Travel Itineary Planner/);
    const post = (body: object) => fetch(base + "/api/itinerary", { method: "POST", body: JSON.stringify(body) });
    const empty = await post({ city: "Goa", interests: "" });
    assert.equal(empty.status, 400);
    assert.deepEqual(await empty.json(), { warning: "Please fill City or Interest to move forward" });
    assert.deepEqual(await (await post({ city: "Goa", interests: "beach" })).json(), { itinerary: "- Beach walk" });
  } finally {
    server.close();
  }
});
