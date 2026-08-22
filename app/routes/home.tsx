import { useState, useEffect } from "react";
import type { Route } from "./+types/home";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Collaborative To-Do REST API Dashboard" },
    { name: "description", content: "Pure HTML REST API Client Dashboard" },
  ];
}

interface TaskItem {
  id: string;
  title: string;
  description?: string;
  isCompleted: boolean;
  dueDate?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

interface LogEntry {
  id: string;
  timestamp: string;
  method: string;
  url: string;
  status: number;
  response: any;
}

export default function Home() {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [filter, setFilter] = useState<"all" | "completed" | "pending">("all");
  const [loading, setLoading] = useState(false);
  const [dbConnected, setDbConnected] = useState<boolean | null>(null);

  // Form states for creating task
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newDueDate, setNewDueDate] = useState("");

  // Target ID state for GET One / Manual testing
  const [targetIdInput, setTargetIdInput] = useState("");
  const [inspectedTaskResult, setInspectedTaskResult] = useState<any | null>(null);

  // Editing state
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);

  // Inspector Logs
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [selectedLog, setSelectedLog] = useState<LogEntry | null>(null);

  const addLog = (method: string, url: string, status: number, response: any) => {
    const entry: LogEntry = {
      id: Math.random().toString(36).substring(7),
      timestamp: new Date().toLocaleTimeString(),
      method,
      url,
      status,
      response,
    };
    setLogs((prev) => [entry, ...prev]);
    setSelectedLog(entry);
  };

  const fetchTasks = async (filterParam = filter) => {
    setLoading(true);
    let url = `/api/tasks?_t=${Date.now()}`;
    if (filterParam === "completed") url += "&completed=true";
    if (filterParam === "pending") url += "&completed=false";

    try {
      const res = await fetch(url, { cache: "no-store" });
      const data = await res.json();
      addLog("GET", url, res.status, data);
      if (res.ok && Array.isArray(data)) {
        setTasks(data);
        setDbConnected(true);
      } else {
        setDbConnected(false);
      }
    } catch (err: any) {
      addLog("GET", url, 500, { error: err.message });
      setDbConnected(false);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks("all");
  }, []);

  const handleFilterChange = (newFilter: "all" | "completed" | "pending") => {
    setFilter(newFilter);
    fetchTasks(newFilter);
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      alert("Title is required!");
      return;
    }

    const payload = {
      title: newTitle.trim(),
      description: newDesc.trim(),
      dueDate: newDueDate ? new Date(newDueDate).toISOString() : null,
    };

    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      addLog("POST", "/api/tasks", res.status, data);

      if (res.status === 201 && data && data.id) {
        setNewTitle("");
        setNewDesc("");
        setNewDueDate("");
        setFilter("all");
        setTasks((prev) => [data, ...prev.filter((t) => t.id !== data.id)]);
        fetchTasks("all");
      } else {
        alert(data.error || "Failed to create task");
      }
    } catch (err: any) {
      addLog("POST", "/api/tasks", 500, { error: err.message });
      alert("Error: " + err.message);
    }
  };

  const handleToggleComplete = async (task: TaskItem) => {
    const nextCompleted = !task.isCompleted;

    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, isCompleted: nextCompleted } : t))
    );

    const url = `/api/tasks/${task.id}`;
    try {
      const res = await fetch(url, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isCompleted: nextCompleted }),
      });
      const data = await res.json();
      addLog("PATCH", url, res.status, data);
      if (res.ok) {
        fetchTasks();
      }
    } catch (err: any) {
      addLog("PATCH", url, 500, { error: err.message });
    }
  };

  const handleDeleteTask = async (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    if (editingTask?.id === id) setEditingTask(null);
    if (inspectedTaskResult?.data?.id === id) setInspectedTaskResult(null);

    const url = `/api/tasks/${id}`;
    try {
      const res = await fetch(url, { method: "DELETE" });
      const data = await res.json();
      addLog("DELETE", url, res.status, data);
      if (res.ok) {
        fetchTasks();
      } else {
        alert(data.error || "Delete failed");
        fetchTasks();
      }
    } catch (err: any) {
      addLog("DELETE", url, 500, { error: err.message });
      fetchTasks();
    }
  };

  const handleInspectTask = async (id: string) => {
    setTargetIdInput(id);
    const url = `/api/tasks/${id}`;
    try {
      const res = await fetch(url, { cache: "no-store" });
      const data = await res.json();
      addLog("GET", url, res.status, data);
      setInspectedTaskResult({ status: res.status, data });
    } catch (err: any) {
      addLog("GET", url, 500, { error: err.message });
      setInspectedTaskResult({ status: 500, data: { error: err.message } });
    }
  };

  const handleManualInspectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetIdInput.trim()) return;
    handleInspectTask(targetIdInput.trim());
  };

  const handleUpdateTaskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask) return;

    const url = `/api/tasks/${editingTask.id}`;
    const updatePayload = {
      title: editingTask.title,
      description: editingTask.description,
      isCompleted: editingTask.isCompleted,
      dueDate: editingTask.dueDate || null,
    };

    setTasks((prev) =>
      prev.map((t) => (t.id === editingTask.id ? { ...t, ...updatePayload } : t))
    );

    try {
      const res = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updatePayload),
      });
      const data = await res.json();
      addLog("PUT", url, res.status, data);
      if (res.ok) {
        setEditingTask(null);
        fetchTasks();
      } else {
        alert(data.error || "Update failed");
        fetchTasks();
      }
    } catch (err: any) {
      addLog("PUT", url, 500, { error: err.message });
      fetchTasks();
    }
  };

  return (
    <div>
      <h1>Collaborative To-Do REST API Dashboard</h1>
      <p>Backend API collection built with React Router standards & MongoDB Mongoose persistence.</p>

      <p>
        <strong>Database Status: </strong>
        {dbConnected === true
          ? "Connected (MongoDB Cloud)"
          : dbConnected === false
          ? "Disconnected"
          : "Checking..."}{" "}
        <button type="button" onClick={() => fetchTasks(filter)}>
          Refresh Tasks
        </button>
      </p>

      <hr />

      {/* 1. CREATE TASK FORM (POST /api/tasks) */}
      <section>
        <h2>1. POST /api/tasks - Create New Task</h2>
        <form onSubmit={handleCreateTask}>
          <p>
            <label htmlFor="title">Title (Required, max 100 characters): </label>
            <br />
            <input
              id="title"
              type="text"
              maxLength={100}
              required
              size={50}
              placeholder="e.g. Design API Routes"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
            />
          </p>

          <p>
            <label htmlFor="description">Description (Optional): </label>
            <br />
            <input
              id="description"
              type="text"
              size={50}
              placeholder="Task details..."
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
            />
          </p>

          <p>
            <label htmlFor="dueDate">Due Date (Optional): </label>
            <br />
            <input
              id="dueDate"
              type="datetime-local"
              value={newDueDate}
              onChange={(e) => setNewDueDate(e.target.value)}
            />
          </p>

          <p>
            <button type="submit">Execute POST /api/tasks</button>
          </p>
        </form>
      </section>

      <hr />

      {/* 2. READ ALL TASKS (GET /api/tasks) */}
      <section>
        <h2>2. GET /api/tasks - Read Tasks Collection</h2>
        <p>
          <strong>Filter Tasks: </strong>
          <button type="button" onClick={() => handleFilterChange("all")}>
            {filter === "all" ? "[ All ]" : "All"}
          </button>{" "}
          <button type="button" onClick={() => handleFilterChange("completed")}>
            {filter === "completed" ? "[ Completed ]" : "Completed"}
          </button>{" "}
          <button type="button" onClick={() => handleFilterChange("pending")}>
            {filter === "pending" ? "[ Pending ]" : "Pending"}
          </button>
        </p>

        {loading && tasks.length === 0 ? (
          <p>Loading tasks from server...</p>
        ) : tasks.length === 0 ? (
          <p>No tasks found. Create a new task above!</p>
        ) : (
          <table border={1} cellPadding={8} cellSpacing={0}>
            <thead>
              <tr>
                <th>Status (PATCH)</th>
                <th>Title</th>
                <th>Description</th>
                <th>Resource ID</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((task) => (
                <tr key={task.id}>
                  <td align="center">
                    <input
                      type="checkbox"
                      checked={task.isCompleted}
                      onChange={() => handleToggleComplete(task)}
                      title="Toggle Complete (PATCH /api/tasks/:id)"
                    />
                    <br />
                    <small>{task.isCompleted ? "COMPLETED" : "PENDING"}</small>
                  </td>
                  <td>
                    <strong>{task.title}</strong>
                  </td>
                  <td>{task.description || "-"}</td>
                  <td>
                    <code>{task.id}</code>
                  </td>
                  <td>
                    <button type="button" onClick={() => handleInspectTask(task.id)}>
                      GET One
                    </button>{" "}
                    <button type="button" onClick={() => setEditingTask(task)}>
                      PUT Edit
                    </button>{" "}
                    <button type="button" onClick={() => handleDeleteTask(task.id)}>
                      DELETE
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <hr />

      {/* 3. READ INDIVIDUAL TASK (GET /api/tasks/:id) */}
      <section>
        <h2>3. GET /api/tasks/:id - Read Individual Task</h2>
        <form onSubmit={handleManualInspectSubmit}>
          <p>
            <label htmlFor="targetId">Enter Resource ID: </label>
            <input
              id="targetId"
              type="text"
              size={36}
              placeholder="e.g. 6a7a8c9d2b0633c717471f23"
              value={targetIdInput}
              onChange={(e) => setTargetIdInput(e.target.value)}
            />{" "}
            <button type="submit">Execute GET /api/tasks/:id</button>
          </p>
        </form>

        {inspectedTaskResult && (
          <div style={{ backgroundColor: "#f9f9f9", padding: "10px", border: "1px border #ccc" }}>
            <h3>
              GET /api/tasks/{targetIdInput} Result (Status Code: {inspectedTaskResult.status})
            </h3>
            <pre style={{ backgroundColor: "#eee", padding: "8px" }}>
              {JSON.stringify(inspectedTaskResult.data, null, 2)}
            </pre>
          </div>
        )}
      </section>

      {/* 4. UPDATE TASK FORM (PUT /api/tasks/:id) */}
      {editingTask && (
        <>
          <hr />
          <section>
            <h2 style={{ color: "purple" }}>
              4. PUT /api/tasks/{editingTask.id} - Edit Task
            </h2>
            <form onSubmit={handleUpdateTaskSubmit}>
              <p>
                <label htmlFor="edit-title">Title: </label>
                <br />
                <input
                  id="edit-title"
                  type="text"
                  required
                  size={50}
                  value={editingTask.title}
                  onChange={(e) =>
                    setEditingTask({ ...editingTask, title: e.target.value })
                  }
                />
              </p>
              <p>
                <label htmlFor="edit-description">Description: </label>
                <br />
                <input
                  id="edit-description"
                  type="text"
                  size={50}
                  value={editingTask.description || ""}
                  onChange={(e) =>
                    setEditingTask({ ...editingTask, description: e.target.value })
                  }
                />
              </p>
              <p>
                <label htmlFor="edit-completed">
                  <input
                    id="edit-completed"
                    type="checkbox"
                    checked={editingTask.isCompleted}
                    onChange={(e) =>
                      setEditingTask({
                        ...editingTask,
                        isCompleted: e.target.checked,
                      })
                    }
                  />{" "}
                  Is Completed
                </label>
              </p>
              <p>
                <button type="submit">Save Changes (Execute PUT)</button>{" "}
                <button type="button" onClick={() => setEditingTask(null)}>
                  Cancel Editing
                </button>
              </p>
            </form>
          </section>
        </>
      )}

      <hr />

      {/* 5. LIVE HTTP REQUEST & RESPONSE INSPECTOR */}
      <section>
        <h2>5. Live HTTP Activity Log & Response Inspector</h2>
        {logs.length === 0 ? (
          <p>No HTTP activity logged yet.</p>
        ) : (
          <div>
            <p>
              <button
                type="button"
                onClick={() => {
                  setLogs([]);
                  setSelectedLog(null);
                }}
              >
                Clear History Logs
              </button>
            </p>
            <table border={1} cellPadding={6} cellSpacing={0}>
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Method</th>
                  <th>URL Path</th>
                  <th>Status</th>
                  <th>Inspect Response</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td>{log.timestamp}</td>
                    <td>
                      <code>{log.method}</code>
                    </td>
                    <td>
                      <code>{log.url}</code>
                    </td>
                    <td>
                      <strong>{log.status}</strong>
                    </td>
                    <td>
                      <button type="button" onClick={() => setSelectedLog(log)}>
                        Inspect Payload
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <h3>Selected Response Payload JSON:</h3>
        {selectedLog ? (
          <div>
            <p>
              <strong>
                {selectedLog.method} {selectedLog.url} - Status Code: {selectedLog.status}
              </strong>
            </p>
            <pre
              style={{
                backgroundColor: "#f4f4f4",
                padding: "10px",
                border: "1px solid #ccc",
                overflowX: "auto",
              }}
            >
              {JSON.stringify(selectedLog.response, null, 2)}
            </pre>
          </div>
        ) : (
          <p>Select a log row above to view the full JSON response payload.</p>
        )}
      </section>
    </div>
  );
}