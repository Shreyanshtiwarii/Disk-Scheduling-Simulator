"""
Database initialization and connection management using SQLite.
"""

import sqlite3
import os

# NOTE on Render's free tier: the filesystem is writable while the service
# is running, but it is NOT persistent — it resets on every redeploy and
# on every restart (including the free-tier "spin down after 15 min idle,
# then cold-start" cycle). So simulation history works fine while the
# service stays up, but don't expect it to survive across restarts on the
# free plan. A paid plan with a persistent disk, or an external database
# (e.g. Render Postgres), would fix that — out of scope for this project.
DB_PATH = os.path.join(os.path.dirname(__file__), "..", "simulation_history.db")


def get_connection() -> sqlite3.Connection:
    """Return a SQLite connection with row factory for dict-like access."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    """Create tables if they don't exist."""
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS simulation_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            algorithm TEXT NOT NULL,
            request_queue TEXT NOT NULL,
            initial_head INTEGER NOT NULL,
            disk_size INTEGER NOT NULL,
            direction TEXT NOT NULL,
            seek_sequence TEXT NOT NULL,
            total_movement INTEGER NOT NULL,
            avg_seek_length REAL NOT NULL,
            execution_time_ms REAL NOT NULL,
            total_requests INTEGER NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    conn.commit()
    conn.close()
