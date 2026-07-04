"""
FCFS (First Come First Serve) Disk Scheduling Algorithm
Processes requests in the order they arrive.
"""

import time


def fcfs(requests: list[int], head: int, disk_size: int = 200, direction: str = "right") -> dict:
    """
    FCFS Disk Scheduling: serves requests in arrival order.
    
    Args:
        requests: List of disk track requests
        head: Initial head position
        disk_size: Total disk size (number of tracks)
        direction: Initial direction (unused for FCFS but kept for API consistency)
    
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

    for i, request in enumerate(requests):
        movement = abs(request - current_pos)
        total_movement += movement

        step = {
            "step": i + 1,
            "from": current_pos,
            "to": request,
            "distance": movement,
            "total_movement": total_movement,
            "pending": [r for r in pending if r != request],
            "completed": completed[:],
            "current_request": request,
            "next_request": requests[i + 1] if i + 1 < len(requests) else None,
        }

        seek_sequence.append(request)
        completed.append(request)
        pending.remove(request)
        current_pos = request
        steps.append(step)

    end_time = time.perf_counter()
    execution_time = round((end_time - start_time) * 1000, 4)  # ms
    avg_seek_length = round(total_movement / len(requests), 2) if requests else 0

    return {
        "algorithm": "FCFS",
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
