"""
C-SCAN (Circular SCAN) Disk Scheduling Algorithm
The head moves in one direction, services requests until end of disk,
then jumps back to the beginning and continues in the same direction.
"""

import time


def cscan(requests: list[int], head: int, disk_size: int = 200, direction: str = "right") -> dict:
    """
    C-SCAN Disk Scheduling: circular scan, always moves in same direction.

    Args:
        requests: List of disk track requests
        head: Initial head position
        disk_size: Total number of tracks (0 to disk_size-1)
        direction: Initial direction ('left' or 'right')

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

    sorted_requests = sorted(set(requests))
    left = sorted([r for r in sorted_requests if r < head])
    right = sorted([r for r in sorted_requests if r >= head])

    if direction.lower() == "right":
        # Go right to end, jump to 0, then service remaining left
        scan_order = right + [disk_size - 1, 0] + left
    else:
        # Go left to 0, jump to end, then service remaining right
        scan_order = list(reversed(left)) + [0, disk_size - 1] + list(reversed(right))

    all_pending = list(requests)
    step_num = 1

    for track in scan_order:
        is_real_request = track in all_pending
        is_boundary = track in (0, disk_size - 1) and not is_real_request

        movement = abs(track - current_pos)
        total_movement += movement

        remaining_pending = [r for r in all_pending if r not in completed and r != track] if is_real_request else [r for r in all_pending if r not in completed]

        step = {
            "step": step_num,
            "from": current_pos,
            "to": track,
            "distance": movement,
            "total_movement": total_movement,
            "pending": remaining_pending,
            "completed": completed[:],
            "current_request": track if is_real_request else None,
            "next_request": None,
            "is_boundary": is_boundary,
            "is_jump": False,
        }

        if is_real_request:
            seek_sequence.append(track)
            completed.append(track)
            all_pending.remove(track)

        current_pos = track
        steps.append(step)
        step_num += 1

    # Mark the jump (from last end to 0)
    for i, step in enumerate(steps):
        if i > 0:
            prev = steps[i - 1]
            if abs(step["to"] - prev["to"]) > disk_size // 2:
                step["is_jump"] = True

    # Fill next_request
    real_steps = [s for s in steps if not s.get("is_boundary")]
    for i, step in enumerate(real_steps):
        step["next_request"] = real_steps[i + 1]["current_request"] if i + 1 < len(real_steps) else None

    end_time = time.perf_counter()
    execution_time = round((end_time - start_time) * 1000, 4)
    avg_seek_length = round(total_movement / len(requests), 2) if requests else 0

    return {
        "algorithm": "C-SCAN",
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
