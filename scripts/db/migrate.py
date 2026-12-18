"""Reproducible Medallion SQL runner for SAAM Market Intelligence (Supabase PostgreSQL).

Usage:
    uv run --with "psycopg[binary]" --with python-dotenv scripts/db/migrate.py
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

from dotenv import load_dotenv
import psycopg

ROOT = Path(__file__).resolve().parents[2]
SQL_DIR = Path(__file__).resolve().parent
ORDERED_LAYERS = [
    "init_database.sql",
    "bronze/ddl_bronze.sql",
    "silver/ddl_silver.sql",
    "silver/ddl_notifications.sql",
    "gold/views_gold.sql",
]


def main() -> int:
    load_dotenv(ROOT / ".env.local")
    database_url = os.getenv("DATABASE_URL", "").strip()
    if not database_url:
        print("ERROR: DATABASE_URL is missing in .env.local (get it from Supabase -> Connect).", file=sys.stderr)
        return 1

    with psycopg.connect(database_url, autocommit=True) as conn:
        with conn.cursor() as cur:
            for filename in ORDERED_LAYERS:
                path = SQL_DIR / filename
                sql = path.read_text(encoding="utf-8")
                cur.execute(sql)
                print(f"OK   applied {filename}")

            cur.execute(
                """
                select table_type, table_name
                from information_schema.tables
                where table_schema = 'public'
                order by table_type, table_name;
                """
            )
            rows = cur.fetchall()

    print("\n--- Verified public schema objects ---")
    for table_type, table_name in rows:
        print(f"  {table_type:<12} public.{table_name}")
    print(f"\nTotal objects verified: {len(rows)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
