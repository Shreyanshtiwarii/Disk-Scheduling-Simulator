"""
C-LOOK (Circular LOOK) Disk Scheduling Algorithm
Like C-SCAN but the head only goes as far as the last request in each direction,
then jumps back to the first request (not to track 0).
"""

import time


def clook(requests: list[int], head: int, disk_size: int = 200, direction: str = "right") -> dict:
    """
    C-LOOK Disk Scheduling: circular look, jumps back to first request.

    Args:
        requests: List of disk track requests
        head: Initial head position
        disk_size: Total disk size (for reference only)
        direction: Initial direction ('left' or 'right')

    Returns:
        Dictionary with seek_sequence, steps, total_movement, avg_seek_length, execution_time
    """
    start_time = time.perf_counter()

    seek_sequence = []
    steps = []
    total_movement = 0
    current_pos = head
    all_pending = list(requests)
    completed = []

    sorted_requests = sorted(set(requests))
    left = sorted([r for r in sorted_requests if r < head])
    right = sorted([r for r in sorted_requests if r >= head])

    if direction.lower() == "right":
        # Go right (ascending), jump to smallest, then finish left side ascending
        order = right + left
    else:
        # Go left (descending), jump to largest, then finish right side descending
        order = list(reversed(left)) + list(reversed(right))

    step_num = 1
    pending = list(requests)

    for i, track in enumerate(order):
        movement = abs(track - current_pos)
        total_movement += movement

        # Detect the circular jump
        is_jump = False
        if i > 0:
            prev_track = order[i - 1]
            if abs(track - prev_track) > disk_size // 2:
                is_jump = True

        remaining = [r for r in pending if r != track]

        step = {
            "step": step_num,
            "from": current_pos,
            "to": track,
            "distance": movement,
            "total_movement": total_movement,
            "pending": remaining,
            "completed": completed[:],
            "current_request": track,
            "next_request": order[i + 1] if i + 1 < len(order) else None,
            "is_boundary": False,
            "is_jump": is_jump,
        }

        seek_sequence.append(track)
        completed.append(track)
        pending.remove(track)
        current_pos = track
        steps.append(step)
        step_num += 1

    end_time = time.perf_counter()
    execution_time = round((end_time - start_time) * 1000, 4)
    avg_seek_length = round(total_movement / len(requests), 2) if requests else 0

    return {
        "algorithm": "C-LOOK",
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
