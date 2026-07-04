"""
Flask Blueprint: Simulation API routes.
"""

from flask import Blueprint, request, jsonify

from algorithms.fcfs import fcfs
from algorithms.sstf import sstf
from algorithms.scan import scan
from algorithms.cscan import cscan
from algorithms.look import look
from algorithms.clook import clook
from models.history import save_simulation, get_all_history, delete_history_by_id, clear_all_history
from utils.helpers import parse_and_validate, error

sim_bp = Blueprint("simulation", __name__)


def run_algo(algo_fn, req_data):
    """Shared handler: parse input → run algorithm → save → return JSON."""
    requests_list, head, disk_size, direction, err = parse_and_validate(req_data)
    if err:
        return err

    result = algo_fn(requests_list, head, disk_size, direction)
    record_id = save_simulation(result, requests_list)
    result["history_id"] = record_id
    return jsonify(result), 200


# ── Individual algorithm endpoints ────────────────────────────────────────────

@sim_bp.route("/simulate/fcfs", methods=["POST"])
def simulate_fcfs():
    return run_algo(fcfs, request.get_json(force=True) or {})


@sim_bp.route("/simulate/sstf", methods=["POST"])
def simulate_sstf():
    return run_algo(sstf, request.get_json(force=True) or {})


@sim_bp.route("/simulate/scan", methods=["POST"])
def simulate_scan():
    return run_algo(scan, request.get_json(force=True) or {})


@sim_bp.route("/simulate/cscan", methods=["POST"])
def simulate_cscan():
    return run_algo(cscan, request.get_json(force=True) or {})


@sim_bp.route("/simulate/look", methods=["POST"])
def simulate_look():
    return run_algo(look, request.get_json(force=True) or {})


@sim_bp.route("/simulate/clook", methods=["POST"])
def simulate_clook():
    return run_algo(clook, request.get_json(force=True) or {})


# ── Comparison endpoint ────────────────────────────────────────────────────────

@sim_bp.route("/compare", methods=["POST"])
def compare():
    """Run all algorithms on the same input and return a comparison table."""
    req_data = request.get_json(force=True) or {}
    requests_list, head, disk_size, direction, err = parse_and_validate(req_data)
    if err:
        return err

    algos = [
        ("FCFS", fcfs),
        ("SSTF", sstf),
        ("SCAN", scan),
        ("C-SCAN", cscan),
        ("LOOK", look),
        ("C-LOOK", clook),
    ]

    results = []
    for name, fn in algos:
        r = fn(requests_list, head, disk_size, direction)
        results.append({
            "algorithm": name,
            "total_movement": r["total_movement"],
            "avg_seek_length": r["avg_seek_length"],
            "execution_time_ms": r["execution_time_ms"],
            "seek_sequence": r["seek_sequence"],
        })

    best = min(results, key=lambda x: x["total_movement"])
    best["is_best"] = True

    return jsonify({
        "comparison": results,
        "best_algorithm": best["algorithm"],
        "input": {
            "requests": requests_list,
            "head": head,
            "disk_size": disk_size,
            "direction": direction,
        }
    }), 200


# ── History endpoints ──────────────────────────────────────────────────────────

@sim_bp.route("/history", methods=["GET"])
def get_history():
    """Return all simulation history records."""
    records = get_all_history()
    return jsonify({"history": records, "count": len(records)}), 200


@sim_bp.route("/history/<int:record_id>", methods=["DELETE"])
def delete_history(record_id: int):
    """Delete a single history record by ID."""
    deleted = delete_history_by_id(record_id)
    if deleted:
        return jsonify({"message": f"Record {record_id} deleted."}), 200
    return error(f"Record {record_id} not found.", 404)


@sim_bp.route("/history", methods=["DELETE"])
def clear_history():
    """Clear all simulation history."""
    count = clear_all_history()
    return jsonify({"message": f"Cleared {count} history records."}), 200
