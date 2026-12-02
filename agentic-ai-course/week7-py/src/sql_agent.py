"""Topic 3: a database agent that turns plain-English questions into SQL
(SQLAlchemy + SQLite), runs it read-only, fixes its own SQL errors, and answers.

Run:  uv run python src/sql_agent.py
"""
import re
from pathlib import Path

from sqlalchemy import create_engine, inspect, text

from llm import ask

DB_FILE = Path(__file__).parent.parent / "shop.db"
engine = create_engine(f"sqlite:///{DB_FILE}")


def seed() -> None:
    """Create a small shop database (customers, products, orders)."""
    with engine.begin() as conn:
        conn.execute(text("DROP TABLE IF EXISTS orders"))
        conn.execute(text("DROP TABLE IF EXISTS products"))
        conn.execute(text("DROP TABLE IF EXISTS customers"))
        conn.execute(text("CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, city TEXT)"))
        conn.execute(text(
            "CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, category TEXT, price REAL)"))
        conn.execute(text(
            "CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER REFERENCES customers(id), "
            "product_id INTEGER REFERENCES products(id), quantity INTEGER, order_date TEXT)"))
        conn.execute(text("INSERT INTO customers VALUES (1,'Amira','Paris'),(2,'Ben','Lyon'),"
                          "(3,'Chloe','Paris'),(4,'Dan','Nice')"))
        conn.execute(text("INSERT INTO products VALUES (1,'Laptop','electronics',1200),"
                          "(2,'Headphones','electronics',150),(3,'Desk','furniture',300),"
                          "(4,'Chair','furniture',120)"))
        conn.execute(text("INSERT INTO orders VALUES (1,1,1,1,'2026-01-05'),(2,1,2,2,'2026-01-20'),"
                          "(3,2,3,1,'2026-02-02'),(4,3,4,4,'2026-02-14'),(5,3,1,1,'2026-03-01'),"
                          "(6,4,2,3,'2026-03-09')"))


def schema_text() -> str:
    """Describe every table and column so the model knows what exists."""
    inspector = inspect(engine)
    lines = []
    for table in inspector.get_table_names():
        cols = ", ".join(f"{c['name']} {c['type']}" for c in inspector.get_columns(table))
        lines.append(f"{table}({cols})")
    return "\n".join(lines)


SYSTEM = """You translate questions into ONE SQLite SELECT statement.
Database schema:
{schema}
Rules: only SELECT (never INSERT, UPDATE, DELETE, DROP). Use JOINs on the id columns.
Reply with the SQL inside a ```sql code block and nothing else."""

FORBIDDEN = re.compile(r"\b(insert|update|delete|drop|alter|create|attach|pragma)\b", re.I)


def extract_sql(reply: str) -> str:
    match = re.search(r"```(?:sql)?\s*\n?(.*?)```", reply, re.DOTALL)
    return (match.group(1) if match else reply).strip().rstrip(";")


def run_readonly(sql: str) -> list[dict]:
    if not sql.lower().lstrip().startswith(("select", "with")) or FORBIDDEN.search(sql):
        raise ValueError("Only read-only SELECT queries are allowed.")
    with engine.connect() as conn:  # no commit, so nothing is ever written
        return [dict(row._mapping) for row in conn.execute(text(sql)).fetchmany(50)]


def answer(question: str, max_attempts: int = 3) -> str:
    system = SYSTEM.format(schema=schema_text())
    prompt = question
    for attempt in range(1, max_attempts + 1):
        sql = extract_sql(ask(prompt, system))
        print(f"  attempt {attempt} SQL: {sql}")
        try:
            rows = run_readonly(sql)
            break
        except Exception as error:  # SQL error or safety block: feed it back
            print(f"  error: {error}")
            prompt = (f"{question}\n\nYour previous SQL was:\n{sql}\n"
                      f"It failed with: {error}\nWrite a corrected query.")
    else:
        return "Could not write a working query."
    print(f"  rows: {rows}")
    return ask(f"Question: {question}\nSQL result rows: {rows}\n"
               "Answer the question in one short sentence using only these rows.")


if __name__ == "__main__":
    seed()
    print("Schema the agent sees:\n" + schema_text())
    for q in [
        "How many customers live in Paris?",
        "What is the total revenue (price x quantity) per product category?",
        "Which customer spent the most money, and how much?",
        "Delete all orders from Dan.",
    ]:
        print(f"\nQ: {q}")
        print("A:", answer(q))
