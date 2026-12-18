// Port of src/core/planner.py: the same class, methods, history and log messages.
import { AIMessage, HumanMessage, type BaseMessage } from "@langchain/core/messages";
import { generateItinerary } from "../chains/itineraryChain.js";
import { getLogger } from "../utils/logger.js";
import { CustomException } from "../utils/customException.js";

const logger = getLogger("planner");

export class TravelPlanner {
  messages: BaseMessage[] = [];
  city = "";
  interests: string[] = [];
  itinerary = "";

  constructor() {
    logger.info("Intilaized TravelPlanner instance");
  }

  setCity(city: string) {
    try {
      this.city = city;
      this.messages.push(new HumanMessage(city));
      logger.info("City set sucesfully");
    } catch (e) {
      logger.error(`error whiile setting city : ${e}`);
      throw new CustomException("Failed to set city", e);
    }
  }

  setInterests(interestsStr: string) {
    try {
      this.interests = interestsStr.split(",").map((i) => i.trim());
      this.messages.push(new HumanMessage(interestsStr));
      logger.info("Interest also set sucesfully..");
    } catch (e) {
      logger.error(`error whiile setting interests : ${e}`);
      throw new CustomException("Failed to set interest", e);
    }
  }

  async createItinerary(): Promise<string> {
    try {
      logger.info(`Gnerating itineary for ${this.city} and for interests : ${JSON.stringify(this.interests)}`);
      const itinerary = await generateItinerary(this.city, this.interests);
      this.itinerary = itinerary;
      this.messages.push(new AIMessage(itinerary));
      logger.info("Itineary generated sucesffully..");
      return itinerary;
    } catch (e) {
      logger.error(`error whiile creating itineary : ${e}`);
      throw new CustomException("Failed to create itineary", e);
    }
  }
}
