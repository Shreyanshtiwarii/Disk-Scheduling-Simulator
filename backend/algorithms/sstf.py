"""
SSTF (Shortest Seek Time First) Disk Scheduling Algorithm
At each step, selects the request closest to the current head position.
"""

import time


def sstf(requests: list[int], head: int, disk_size: int = 200, direction: str = "right") -> dict:
    """
    SSTF Disk Scheduling: always serves the nearest pending request.

    Args:
        requests: List of disk track requests
        head: Initial head position
        disk_size: Total disk size
        direction: Unused but kept for API consistency

    Returns:
        Dictionary with seek_sequence, steps, total_movement, avg_seek_length, execution_time
    """
    start_time = time.perf_counter()

    seek_sequence = []
    steps = []
    total_movement = 0
    current_pos = head
    pending = list(requests)
    completed = []

    step_num = 1
    while pending:
        # Find the closest request
        nearest = min(pending, key=lambda r: abs(r - current_pos))
        movement = abs(nearest - current_pos)
        total_movement += movement

        next_candidates = [r for r in pending if r != nearest]
        next_req = min(next_candidates, key=lambda r: abs(r - current_pos)) if next_candidates else None

        step = {
            "step": step_num,
            "from": current_pos,
            "to": nearest,
            "distance": movement,
            "total_movement": total_movement,
            "pending": [r for r in pending if r != nearest],
            "completed": completed[:],
            "current_request": nearest,
            "next_request": next_req,
        }

        seek_sequence.append(nearest)
        completed.append(nearest)
        pending.remove(nearest)
        current_pos = nearest
        steps.append(step)
        step_num += 1

    end_time = time.perf_counter()
    execution_time = round((end_time - start_time) * 1000, 4)
    avg_seek_length = round(total_movement / len(requests), 2) if requests else 0

    return {
        "algorithm": "SSTF",
        "initial_head": head,
        "disk_size": disk_size,
        "direction": direction,
        "seek_sequence": [head] + seek_sequence,
        "steps": steps,
        "total_movement": total_movement,
        "avg_seek_length": avg_seek_length,
        "execution_time_ms": execution_time,
        "total_requests": len(requests),
    }
