
from flask import Flask, render_template, request, jsonify
import sqlite3
from datetime import date, datetime
from pathlib import Path

app = Flask(__name__)

DATABASE = Path(__file__).with_name("taskwise.db")


# DATABASE CONNECTION
def get_db():
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    return conn


# CREATE DATABASE TABLE
def create_table():
    with get_db() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS tasks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                description TEXT DEFAULT '',
                category TEXT NOT NULL,
                priority TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'Pending',
                due_date TEXT NOT NULL,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )
        """)
        conn.commit()


# AI TASK PRIORITIZATION
def calculate_ai_score(task):
    score = 0

    priority_scores = {
        "High": 40,
        "Medium": 25,
        "Low": 10
    }

    score += priority_scores.get(task["priority"], 10)

    if task["status"] == "Completed":
        return 0

    try:
        deadline = datetime.strptime(
            task["due_date"], "%Y-%m-%d"
        ).date()

        days_left = (deadline - date.today()).days

        if days_left < 0:
            score += 50
        elif days_left == 0:
            score += 40
        elif days_left <= 2:
            score += 30
        elif days_left <= 7:
            score += 20
        else:
            score += 5

    except ValueError:
        score += 0

    return score


def get_ai_recommendation(tasks):
    pending_tasks = [
        task for task in tasks
        if task["status"] != "Completed"
    ]

    if not pending_tasks:
        return {
            "title": "All caught up!",
            "message": "You have no pending tasks. Great work!"
        }

    best_task = max(
        pending_tasks,
        key=calculate_ai_score
    )

    score = calculate_ai_score(best_task)

    return {
        "title": best_task["title"],
        "message": (
            f"Recommended task: {best_task['title']}. "
            f"Category: {best_task['category']}. "
            f"Priority score: {score}/90. "
            "Complete this task first based on its priority "
            "and deadline."
        )
    }


# HOME PAGE
@app.route("/")
def home():
    return render_template("index.html")


# GET ALL TASKS
@app.route("/api/tasks", methods=["GET"])
def get_tasks():
    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM tasks ORDER BY id DESC"
        ).fetchall()

    tasks = [dict(row) for row in rows]

    for task in tasks:
        task["ai_score"] = calculate_ai_score(task)

    tasks.sort(
        key=lambda task: task["ai_score"],
        reverse=True
    )

    return jsonify({
        "tasks": tasks,
        "recommendation": get_ai_recommendation(tasks)
    })


# ADD NEW TASK
@app.route("/api/tasks", methods=["POST"])
def add_task():
    data = request.get_json(silent=True) or {}

    title = data.get("title", "").strip()
    description = data.get("description", "").strip()
    category = data.get("category", "")
    priority = data.get("priority", "")
    due_date = data.get("due_date", "")

    if not title:
        return jsonify({"error": "Task title is required"}), 400

    if category not in ["Study", "Office", "Personal"]:
        return jsonify({"error": "Invalid category"}), 400

    if priority not in ["High", "Medium", "Low"]:
        return jsonify({"error": "Invalid priority"}), 400

    try:
        datetime.strptime(due_date, "%Y-%m-%d")
    except ValueError:
        return jsonify({"error": "Please select a valid deadline"}), 400

    with get_db() as conn:
        conn.execute("""
            INSERT INTO tasks
            (title, description, category, priority, status, due_date)
            VALUES (?, ?, ?, ?, ?, ?)
        """, (
            title,
            description,
            category,
            priority,
            "Pending",
            due_date
        ))
        conn.commit()

    return jsonify({"message": "Task added successfully!"}), 201


# UPDATE TASK STATUS
@app.route("/api/tasks/<int:task_id>", methods=["PATCH"])
def update_task(task_id):
    data = request.get_json(silent=True) or {}
    status = data.get("status")

    if status not in ["Pending", "In Progress", "Completed"]:
        return jsonify({"error": "Invalid task status"}), 400

    with get_db() as conn:
        result = conn.execute("""
            UPDATE tasks SET status = ?
            WHERE id = ?
        """, (status, task_id))

        conn.commit()

        if result.rowcount == 0:
            return jsonify({"error": "Task not found"}), 404

    return jsonify({"message": "Task updated successfully!"})


# DELETE TASK
@app.route("/api/tasks/<int:task_id>", methods=["DELETE"])
def delete_task(task_id):
    with get_db() as conn:
        result = conn.execute(
            "DELETE FROM tasks WHERE id = ?",
            (task_id,)
        )

        conn.commit()

        if result.rowcount == 0:
            return jsonify({"error": "Task not found"}), 404

    return jsonify({"message": "Task deleted successfully!"})


# START APPLICATION
if __name__ == "__main__":
    create_table()
    app.run(debug=True)
