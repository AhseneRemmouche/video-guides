// Read-only order lookups (agent/agents/order_agent.py).
import type { ChatTool } from "../llm.js";
import { fetchAll, fetchOne } from "../db.js";

const SELECT = `
    SELECT o.order_id, c.name AS customer_name, c.email AS email, p.name AS product, o.status
    FROM orders o
    JOIN customers c ON c.customer_id = o.customer_id
    JOIN products p ON p.product_id = o.product_id
`;

async function searchOrders(args: Record<string, unknown>): Promise<unknown> {
  const sql = SELECT + " WHERE CAST(o.order_id AS TEXT) ILIKE :q OR p.name ILIKE :q OR o.status ILIKE :q";
  return fetchAll(sql, { q: `%${String(args.query)}%` });
}

async function getOrder(args: Record<string, unknown>): Promise<unknown> {
  return (await fetchOne(SELECT + " WHERE o.order_id = :oid", { oid: Number(args.order_id) })) ?? {};
}

export const NAME = "order_agent";
export const DESCRIPTION = "Looks up orders (read-only).";
export const TOOLS = { search_orders: searchOrders, get_order: getOrder };
export const TOOL_SCHEMAS: ChatTool[] = [
  {
    type: "function",
    function: {
      name: "search_orders",
      description: "Search orders by id, product name, or status keyword.",
      parameters: { type: "object", properties: { query: { type: "string" } }, required: ["query"] },
    },
  },
  {
    type: "function",
    function: {
      name: "get_order",
      description: "Look up a single order (includes customer name/email) by numeric order id.",
      parameters: { type: "object", properties: { order_id: { type: "integer" } }, required: ["order_id"] },
    },
  },
];
