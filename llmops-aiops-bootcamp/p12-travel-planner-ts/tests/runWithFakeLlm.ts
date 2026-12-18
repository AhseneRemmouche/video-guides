// Run the planner with a fake chat model: no key, no network, no cost.   npm run fake
import { FakeListChatModel } from "@langchain/core/utils/testing";
import { setLlm } from "../src/chains/itineraryChain.js";
import { TravelPlanner } from "../src/core/planner.js";

setLlm(new FakeListChatModel({ responses: ["- 9:00 Red Fort\n- 11:30 Lotus Temple\n- 13:30 Lunch nearby"] }));

const planner = new TravelPlanner();
planner.setCity("Delhi");
planner.setInterests("Red Fort, Lotus Temple");
const itinerary = await planner.createItinerary();

console.log("\nInterests as a list:", planner.interests);
console.log("History:", planner.messages.map((m) => `${m.getType()}: ${JSON.stringify(m.content)}`));
console.log("Itinerary:\n" + itinerary);
