// Topic 7: several agents changing ONE shared resource at the same time.
// Part A: no coordination -> a race condition oversells stock.
// Part B: optimistic concurrency (version check) -> conflicts detected and resolved.
// Run: npm run shared
import { z } from "zod";
import { askJson } from "./llm.js";

const EMAILS: Record<string, string> = {
  "agent-1": "Hi, I'd like to order 3 of the Oak desks for our office please.",
  "agent-2": "Can you send me two Oak desks? Thanks, Ben",
  "agent-3": "We need 4 oak desks for the new meeting room.",
};

const Order = z.object({ item: z.string(), quantity: z.number().int() });
type Order = z.infer<typeof Order>;

async function parseOrder(email: string): Promise<Order> {
  return Order.parse(
    await askJson('Extract the order from this email as JSON {"item": "...", "quantity": <integer>}. Use the item name in lowercase.\n\n' + email),
  );
}

// A seeded random generator so both runs see the same "network delays".
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const delay = () => new Promise((r) => setTimeout(r, rand() * 10));

class Inventory {
  version = 0;
  log: string[] = [];
  private busy: Promise<void> = Promise.resolve(); // a simple async lock
  constructor(public stock: number) {}

  async read(): Promise<[number, number]> {
    await delay();
    return [this.stock, this.version];
  }

  async writeUnsafe(newStock: number) {
    await delay();
    this.stock = newStock;
    this.version++;
  }

  /** Write only if nobody else wrote since we read. Atomic thanks to the lock. */
  async compareAndSet(expectedVersion: number, newStock: number): Promise<boolean> {
    const previous = this.busy;
    let release!: () => void;
    this.busy = new Promise((r) => (release = r));
    await previous;
    try {
      if (this.version !== expectedVersion) return false; // conflict detected
      this.stock = newStock;
      this.version++;
      return true;
    } finally {
      release();
    }
  }
}

async function reserveUnsafe(inv: Inventory, agent: string, order: Order): Promise<number> {
  const [stock] = await inv.read(); // 1. read
  if (stock >= order.quantity) { // 2. decide
    await inv.writeUnsafe(stock - order.quantity); // 3. write (others may have written meanwhile!)
    inv.log.push(`${agent}: reserved ${order.quantity} (saw stock ${stock})`);
    return order.quantity;
  }
  inv.log.push(`${agent}: rejected, saw only ${stock}`);
  return 0;
}

async function reserveSafe(inv: Inventory, agent: string, order: Order, retries = 5): Promise<number> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    const [stock, version] = await inv.read();
    const granted = Math.min(order.quantity, stock); // resolution policy: partial fill
    await delay(); // the agent "thinks" before writing
    if (granted === 0) {
      inv.log.push(`${agent}: rejected, out of stock`);
      return 0;
    }
    if (await inv.compareAndSet(version, stock - granted)) {
      inv.log.push(`${agent}: reserved ${granted}/${order.quantity} (attempt ${attempt})`);
      return granted;
    }
    inv.log.push(`${agent}: CONFLICT on attempt ${attempt} (version ${version} is stale), retrying`);
  }
  inv.log.push(`${agent}: gave up after ${retries} conflicts`);
  return 0;
}

const orders: Record<string, Order> = {};
for (const [agent, email] of Object.entries(EMAILS)) orders[agent] = await parseOrder(email); // LLM step
console.log("orders parsed by the LLM:", orders);

for (const [title, reserve] of [
  ["A. no coordination", reserveUnsafe],
  ["B. version check + retry", reserveSafe],
] as const) {
  seed = 7;
  const inv = new Inventory(6);
  const granted = await Promise.all(Object.entries(orders).map(([a, o]) => reserve(inv, a, o)));
  const promised = granted.reduce((s, n) => s + n, 0);
  console.log(`\n=== ${title} ===`);
  console.log(inv.log.map((l) => "  " + l).join("\n"));
  console.log(`  units promised to customers: ${promised}   stock left: ${inv.stock}   (started with 6)`);
  console.log(promised > 6 ? "  OVERSOLD!" : "  consistent: promised + left = 6");
}
