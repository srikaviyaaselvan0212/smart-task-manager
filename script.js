const taskForm = document.getElementById("taskForm");
const taskList = document.getElementById("taskList");
const formMessage = document.getElementById("formMessage");

let allTasks = [];


// DISPLAY TODAY'S DATE
document.getElementById("todayDate").textContent =
    new Date().toLocaleDateString("en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric"
    });


// SET MINIMUM DEADLINE TO TODAY
document.getElementById("dueDate").min =
    new Date().toISOString().split("T")[0];


// LOAD TASKS FROM DATABASE
async function loadTasks() {
    try {
        const response = await fetch("/api/tasks");

        if (!response.ok) {
            throw new Error("Unable to load tasks");
        }

        const data = await response.json();

        allTasks = data.tasks;

        updateDashboard();
        updateAIRecommendation(data.recommendation);
        displayTasks();

    } catch (error) {
        taskList.innerHTML =
            '<p class="error-message">Unable to load tasks. Please refresh the page.</p>';

        console.error(error);
    }
}


// UPDATE DASHBOARD
function updateDashboard() {
    const total = allTasks.length;

    const pending = allTasks.filter(
        task => task.status === "Pending"
    ).length;

    const progress = allTasks.filter(
        task => task.status === "In Progress"
    ).length;

    const completed = allTasks.filter(
        task => task.status === "Completed"
    ).length;

    document.getElementById("totalTasks").textContent = total;
    document.getElementById("pendingTasks").textContent = pending;
    document.getElementById("progressTasks").textContent = progress;
    document.getElementById("completedTasks").textContent = completed;
}


// UPDATE AI RECOMMENDATION
function updateAIRecommendation(recommendation) {
    document.getElementById("aiTitle").textContent =
        recommendation.title;

    document.getElementById("aiMessage").textContent =
        recommendation.message;
}


// ADD NEW TASK
taskForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const task = {
        title: document.getElementById("title").value.trim(),
        description: document.getElementById("description").value.trim(),
        category: document.getElementById("category").value,
        priority: document.getElementById("priority").value,
        due_date: document.getElementById("dueDate").value
    };

    try {
        const response = await fetch("/api/tasks", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(task)
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || "Unable to add task");
        }

        formMessage.textContent = result.message;
        formMessage.style.color = "#27845a";

        taskForm.reset();

        document.getElementById("priority").value = "Medium";
        document.getElementById("dueDate").min =
            new Date().toISOString().split("T")[0];

        await loadTasks();

    } catch (error) {
        formMessage.textContent = error.message;
        formMessage.style.color = "#d95363";
    }
});


// DISPLAY TASKS
function displayTasks() {
    const search = document.getElementById("searchInput")
        .value.toLowerCase();

    const category = document.getElementById("categoryFilter").value;
    const status = document.getElementById("statusFilter").value;

    const filteredTasks = allTasks.filter(task => {
        const matchesSearch =
            task.title.toLowerCase().includes(search) ||
            task.description.toLowerCase().includes(search);

        const matchesCategory =
            category === "All" || task.category === category;

        const matchesStatus =
            status === "All" || task.status === status;

        return matchesSearch && matchesCategory && matchesStatus;
    });

    if (filteredTasks.length === 0) {
        taskList.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">▤</div>
                <h3>No tasks found</h3>
                <p>Add a new task or change your filters.</p>
            </div>
        `;
        return;
    }

    taskList.innerHTML = filteredTasks.map(task => {
        const priorityClass =
            "priority-" + task.priority.toLowerCase();

        const dueDate = new Date(
            task.due_date + "T00:00:00"
        ).toLocaleDateString("en-IN");

        return `
            <div class="task-card">

                <div class="task-header">
                    <div>
                        <h3>${escapeHTML(task.title)}</h3>

                        <p class="task-description">
                            ${escapeHTML(task.description || "No description provided")}
                        </p>
                    </div>
                </div>

                <div class="task-meta">
                    <span class="tag ${priorityClass}">
                        ${escapeHTML(task.priority)} Priority
                    </span>

                    <span class="tag category-tag">
                        ${escapeHTML(task.category)}
                    </span>

                    <span class="tag status-tag">
                        ${escapeHTML(task.status)}
                    </span>
                </div>

                <div class="task-footer">

                    <small>
                        Deadline: ${dueDate}
                        &nbsp; | &nbsp;
                        AI Score: ${task.ai_score}
                    </small>

                    <div class="task-actions">

                        <select
                            onchange="updateTaskStatus(${task.id}, this.value)"
                            aria-label="Update task status"
                        >
                            <option value="Pending"
                                ${task.status === "Pending" ? "selected" : ""}>
                                Pending
                            </option>

                            <option value="In Progress"
                                ${task.status === "In Progress" ? "selected" : ""}>
                                In Progress
                            </option>

                            <option value="Completed"
                                ${task.status === "Completed" ? "selected" : ""}>
                                Completed
                            </option>
                        </select>

                        <button onclick="deleteTask(${task.id})">
                            Delete
                        </button>

                    </div>

                </div>

            </div>
        `;
    }).join("");
}


// SAFE TEXT DISPLAY
function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}


// UPDATE TASK STATUS
async function updateTaskStatus(id, status) {
    try {
        const response = await fetch(`/api/tasks/${id}`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ status })
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || "Update failed");
        }

        await loadTasks();

    } catch (error) {
        alert(error.message);
    }
}


// DELETE TASK
async function deleteTask(id) {
    if (!confirm("Are you sure you want to delete this task?")) {
        return;
    }

    try {
        const response = await fetch(`/api/tasks/${id}`, {
            method: "DELETE"
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || "Delete failed");
        }

        await loadTasks();

    } catch (error) {
        alert(error.message);
    }
}


// SEARCH AND FILTER
document.getElementById("searchInput")
    .addEventListener("input", displayTasks);

document.getElementById("categoryFilter")
    .addEventListener("change", displayTasks);

document.getElementById("statusFilter")
    .addEventListener("change", displayTasks);


// INITIAL LOAD
loadTasks();
