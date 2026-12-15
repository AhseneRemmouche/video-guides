"""Day 4 - tool calling with Claude (no OpenAI key).

Same get_ticket_price(city) tool and tool-call loop as day4_tools.py, on
Anthropic's Claude. What changes: the schema key is "input_schema" (there is
no {"type": "function"} wrapper), Claude asks for a tool by stopping with
stop_reason == "tool_use", and our answers go back as "tool_result" blocks
inside ONE user message. Claude calls tools reliably; the fallback is kept
so the script behaves like the original if it ever answers without the tool.
"""

from common_claude import MODEL, banner, get_claude, text_of

claude = get_claude()

MAX_TOKENS = 1000

SYSTEM = (
    "You are a helpful assistant for an airline called FlightAI. Give short, "
    "courteous answers. Use the get_ticket_price tool when asked about prices."
)

TICKET_PRICES = {"london": "$799", "paris": "$899", "tokyo": "$1400", "berlin": "$499"}


def get_ticket_price(destination_city):
    print(f"[tool] get_ticket_price called for: {destination_city}", flush=True)
    price = TICKET_PRICES.get(destination_city.lower(), "an unknown price")
    return f"The price of a ticket to {destination_city} is {price}"


price_function = {
    "name": "get_ticket_price",
    "description": "Get the price of a return ticket to the destination city.",
    "input_schema": {
        "type": "object",
        "properties": {
            "destination_city": {
                "type": "string",
                "description": "The city that the customer wants to travel to",
            },
        },
        "required": ["destination_city"],
        "additionalProperties": False,
    },
}

tools = [price_function]


def handle_tool_calls(content):
    results = []
    for block in content:
        if block.type == "tool_use" and block.name == "get_ticket_price":
            city = block.input.get("destination_city")  # already a dict, no json.loads
            price_details = get_ticket_price(city)
            results.append(
                {
                    "type": "tool_result",
                    "tool_use_id": block.id,
                    "content": price_details,
                }
            )
    return results


def run_query(user_message):
    banner(f"Query: {user_message!r}")

    messages = [
        {"role": "user", "content": user_message},
    ]

    response = claude.messages.create(
        model=MODEL, max_tokens=MAX_TOKENS, system=SYSTEM, messages=messages, tools=tools
    )
    tool_called = response.stop_reason == "tool_use"

    if tool_called:
        print(f"[ok] Claude '{MODEL}' DID emit a tool call.")
        while response.stop_reason == "tool_use":
            messages.append({"role": "assistant", "content": response.content})
            messages.append({"role": "user", "content": handle_tool_calls(response.content)})
            response = claude.messages.create(
                model=MODEL, max_tokens=MAX_TOKENS, system=SYSTEM, messages=messages, tools=tools
            )
        print("\nFINAL ANSWER (model used the tool result):")
        print(text_of(response))
    else:
        print(
            f"[fallback] Claude '{MODEL}' did NOT emit a tool call "
            f"(stop_reason={response.stop_reason!r}). Falling back to calling the "
            "function directly."
        )
        print("Model's raw reply was:")
        print(f"  {text_of(response)!r}")
        # Fallback: call the tool ourselves for the city in the query.
        city = "London"  # the query we run asks about London
        direct = get_ticket_price(city)
        print("\nFINAL ANSWER (direct function call fallback):")
        print(direct)


if __name__ == "__main__":
    run_query("How much is a ticket to London?")
