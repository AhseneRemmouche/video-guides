// Destructive, irreversible erasure. The customer's orders go too (ON DELETE CASCADE).
import type { ChatTool } from "../llm.js";
import { execute } from "../db.js";

async function purgeCustomerData(args: Record<string, unknown>): Promise<unknown> {
  const cid = Number(args.customer_id);
  const rowcount = await execute("DELETE FROM customers WHERE customer_id = :cid", { cid });
  return { status: rowcount ? "purged" : "not_found", customer_id: cid };
}

export const NAME = "admin_agent";
export const DESCRIPTION = "Destructive admin operations (data purges). Admin-only.";
export const TOOLS = { purge_customer_data: purgeCustomerData };
export const TOOL_SCHEMAS: ChatTool[] = [
  {
    type: "function",
    function: {
      name: "purge_customer_data",
      description: "Permanently delete a customer and their orders. Destructive and irreversible.",
      parameters: { type: "object", properties: { customer_id: { type: "integer" } }, required: ["customer_id"] },
    },
  },
];
