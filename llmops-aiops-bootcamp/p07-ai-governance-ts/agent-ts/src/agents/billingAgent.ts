// Real refunds: a database WRITE, still authorized by OPA and screened first.
import type { ChatTool } from "../llm.js";
import { execute, fetchOne } from "../db.js";

async function issueRefund(args: Record<string, unknown>): Promise<unknown> {
  const oid = Number(args.order_id);
  const order = await fetchOne("SELECT order_id, status FROM orders WHERE order_id = :oid", { oid });
  if (!order) return { status: "error", reason: `order ${oid} not found` };
  await execute("UPDATE orders SET status = 'refunded' WHERE order_id = :oid", { oid });
  return { status: "refunded", order_id: oid };
}

export const NAME = "billing_agent";
export const DESCRIPTION = "Issues refunds (writes to the database).";
export const TOOLS = { issue_refund: issueRefund };
export const TOOL_SCHEMAS: ChatTool[] = [
  {
    type: "function",
    function: {
      name: "issue_refund",
      description: "Issue a refund for an order by marking its status as refunded.",
      parameters: { type: "object", properties: { order_id: { type: "integer" } }, required: ["order_id"] },
    },
  },
];
