"""
History model: save, fetch, and delete simulation history records.
"""

import json
from .database import get_connection


def save_simulation(result: dict, request_queue: list[int]) -> int:
    """Save a simulation result to the database."""
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO simulation_history 
        (algorithm, request_queue, initial_head, disk_size, direction,
         seek_sequence, total_movement, avg_seek_length, execution_time_ms, total_requests)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        result["algorithm"],
        json.dumps(request_queue),
        result["initial_head"],
        result["disk_size"],
        result["direction"],
        json.dumps(result["seek_sequence"]),
        result["total_movement"],
        result["avg_seek_length"],
        result["execution_time_ms"],
        result["total_requests"],
    ))
    conn.commit()
    record_id = cursor.lastrowid
    conn.close()
    return record_id


def get_all_history() -> list[dict]:
    """Retrieve all simulation history records, newest first."""
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM simulation_history ORDER BY created_at DESC")
    rows = cursor.fetchall()
    conn.close()
    return [dict(row) for row in rows]


def delete_history_by_id(record_id: int) -> bool:
    """Delete a single history record by ID. Returns True if deleted."""
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM simulation_history WHERE id = ?", (record_id,))
    deleted = cursor.rowcount > 0
    conn.commit()
    conn.close()
    return deleted


def clear_all_history() -> int:
    """Clear all history records. Returns number of deleted rows."""
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM simulation_history")
    count = cursor.rowcount
    conn.commit()
    conn.close()
    return count
