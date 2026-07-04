"""
Utility helpers for input validation and request parsing.
"""

from flask import jsonify


def parse_and_validate(data: dict) -> tuple[list[int] | None, int | None, int | None, str | None, dict | None]:
    """
    Parse and validate incoming simulation request data.
    
    Returns:
        (requests, head, disk_size, direction, error_response)
        If error_response is not None, return it directly from the route.
    """
    # --- requests ---
    raw_requests = data.get("requests", "")
    if not raw_requests and not isinstance(raw_requests, list):
        return None, None, None, None, error("Request queue cannot be empty.")

    if isinstance(raw_requests, list):
        requests_list = raw_requests
    else:
        try:
            requests_list = [int(x.strip()) for x in str(raw_requests).split() if x.strip()]
        except ValueError:
            return None, None, None, None, error("Request queue must contain only integers.")

    if not requests_list:
        return None, None, None, None, error("Request queue cannot be empty.")
    if len(requests_list) > 2000:
        return None, None, None, None, error("Request queue too large (max 2000 requests).")

    # --- head ---
    try:
        head = int(data.get("head", -1))
    except (ValueError, TypeError):
        return None, None, None, None, error("Initial head position must be an integer.")

    # --- disk_size ---
    try:
        disk_size = int(data.get("disk_size", 200))
    except (ValueError, TypeError):
        return None, None, None, None, error("Disk size must be a positive integer.")

    if disk_size <= 0:
        return None, None, None, None, error("Disk size must be greater than 0.")
    if disk_size > 1_000_000:
        return None, None, None, None, error("Disk size too large (max 1,000,000).")

    # --- head range ---
    if head < 0 or head >= disk_size:
        return None, None, None, None, error(f"Head position must be between 0 and {disk_size - 1}.")

    # --- direction ---
    direction = str(data.get("direction", "right")).strip().lower()
    if direction not in ("left", "right"):
        direction = "right"

    # --- validate request values ---
    for r in requests_list:
        if r < 0 or r >= disk_size:
            return None, None, None, None, error(
                f"Request {r} is outside disk range [0, {disk_size - 1}]."
            )

    return requests_list, head, disk_size, direction, None


def error(message: str, status: int = 400):
    """Build a JSON error response tuple."""
    return jsonify({"error": message}), status
