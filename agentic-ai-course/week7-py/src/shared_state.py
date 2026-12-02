"""Topic 7: several agents changing ONE shared resource at the same time.

Three sales agents read customer emails (the LLM turns each email into a structured
order), then all try to reserve stock from the same inventory concurrently.

  part A - no coordination: a race condition oversells the stock
  part B - optimistic concurrency: each write checks a version number; on a
           conflict the agent re-reads and resolves it (partial fill or reject)

Run:  uv run python src/shared_state.py
"""
import asyncio
import random

from pydantic import BaseModel

from llm import ask_json

EMAILS = {
    "agent-1": "Hi, I'd like to order 3 of the Oak desks for our office please.",
    "agent-2": "Can you send me two Oak desks? Thanks, Ben",
    "agent-3": "We need 4 oak desks for the new meeting room.",
}


class Order(BaseModel):
    item: str
    quantity: int


def parse_order(email: str) -> Order:
    return Order.model_validate(ask_json(
        'Extract the order from this email as JSON {"item": "...", "quantity": <integer>}. '
        "Use the item name in lowercase.\n\n" + email))


class Inventory:
    """The shared resource: stock level plus a version number that changes on every write."""

    def __init__(self, stock: int):
        self.stock, self.version = stock, 0
        self.lock = asyncio.Lock()
        self.log: list[str] = []

    async def read(self) -> tuple[int, int]:
        await asyncio.sleep(random.uniform(0, 0.01))  # simulated network delay
        return self.stock, self.version

    async def write_unsafe(self, new_stock: int) -> None:
        await asyncio.sleep(random.uniform(0, 0.01))
        self.stock, self.version = new_stock, self.version + 1

    async def compare_and_set(self, expected_version: int, new_stock: int) -> bool:
        """Write only if nobody else wrote since we read. Atomic thanks to the lock."""
        async with self.lock:
            if self.version != expected_version:
                return False  # conflict detected
            self.stock, self.version = new_stock, self.version + 1
            return True


async def reserve_unsafe(inv: Inventory, agent: str, order: Order) -> int:
    stock, _ = await inv.read()                 # 1. read
    if stock >= order.quantity:                 # 2. decide
        await inv.write_unsafe(stock - order.quantity)  # 3. write (others may have written meanwhile!)
        inv.log.append(f"{agent}: reserved {order.quantity} (saw stock {stock})")
        return order.quantity
    inv.log.append(f"{agent}: rejected, saw only {stock}")
    return 0


async def reserve_safe(inv: Inventory, agent: str, order: Order, retries: int = 5) -> int:
    for attempt in range(1, retries + 1):
        stock, version = await inv.read()
        granted = min(order.quantity, stock)    # resolution policy: partial fill
        await asyncio.sleep(random.uniform(0, 0.01))  # the agent "thinks" before writing
        if granted == 0:
            inv.log.append(f"{agent}: rejected, out of stock")
            return 0
        if await inv.compare_and_set(version, stock - granted):
            inv.log.append(f"{agent}: reserved {granted}/{order.quantity} (attempt {attempt})")
            return granted
        inv.log.append(f"{agent}: CONFLICT on attempt {attempt} (version {version} is stale), retrying")
    inv.log.append(f"{agent}: gave up after {retries} conflicts")
    return 0


async def main() -> None:
    orders = {agent: parse_order(email) for agent, email in EMAILS.items()}  # LLM step
    print("orders parsed by the LLM:", {a: o.model_dump() for a, o in orders.items()})
    for title, reserve in [("A. no coordination", reserve_unsafe), ("B. version check + retry", reserve_safe)]:
        random.seed(7)
        inv = Inventory(stock=6)
        granted = await asyncio.gather(*(reserve(inv, a, o) for a, o in orders.items()))
        print(f"\n=== {title} ===")
        print("\n".join("  " + line for line in inv.log))
        print(f"  units promised to customers: {sum(granted)}   stock left: {inv.stock}   (started with 6)")
        print("  OVERSOLD!" if sum(granted) > 6 else "  consistent: promised + left = 6")


if __name__ == "__main__":
    asyncio.run(main())
