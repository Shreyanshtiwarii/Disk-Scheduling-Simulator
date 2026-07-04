"""
Disk Scheduling Simulator — Flask Backend Entry Point
Run with: python app.py
"""

import sys
import os

sys.path.insert(0, os.path.dirname(__file__))

from flask import Flask, jsonify, request as flask_request, render_template

from models.database import init_db
from routes.simulation import sim_bp

# templates/ and static/ live next to this file (backend/templates, backend/static),
# which are Flask's default folder names — no extra config needed.
app = Flask(__name__)

# Manual CORS — no flask-cors dependency needed
@app.after_request
def add_cors(response):
    response.headers["Access-Control-Allow-Origin"]  = "*"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, DELETE, OPTIONS"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type"
    return response

@app.before_request
def handle_options():
    if flask_request.method == "OPTIONS":
        resp = app.make_default_options_response()
        return resp

# Initialize database on startup
init_db()

# Register blueprints
app.register_blueprint(sim_bp)


# ── Frontend page routes ────────────────────────────────────────────────────
@app.route("/")
def index():
    return render_template("index.html")


@app.route("/simulation")
@app.route("/simulation.html")  # kept so any old bookmarked/relative links still work
def simulation_page():
    return render_template("simulation.html")


@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "message": "Disk Scheduling Simulator API running."})


@app.errorhandler(404)
def not_found(e):
    return jsonify({"error": "Endpoint not found."}), 404


@app.errorhandler(405)
def method_not_allowed(e):
    return jsonify({"error": "Method not allowed."}), 405


@app.errorhandler(500)
def internal_error(e):
    return jsonify({"error": "Internal server error."}), 500


if __name__ == "__main__":
    # Render (and most hosts) assign the port via the PORT env var.
    # Locally, this just falls back to 5000 as before.
    port = int(os.environ.get("PORT", 5000))
    is_local = os.environ.get("RENDER") is None
    print("=" * 55)
    print("  Disk Scheduling Simulator — Backend API")
    print(f"  Running at http://127.0.0.1:{port}")
    print("=" * 55)
    app.run(debug=is_local, host="0.0.0.0", port=port)
