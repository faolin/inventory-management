"""
Tests for task API endpoints.
"""
import itertools

import pytest

import main


@pytest.fixture(autouse=True)
def reset_tasks():
    """Clear in-memory tasks so each test starts empty."""
    main.tasks.clear()
    main._task_sequence = itertools.count(1)
    yield
    main.tasks.clear()


@pytest.fixture
def task_payload():
    """A valid task request."""
    return {"title": "Check Q4 stock", "priority": "high", "dueDate": "2026-12-15"}


class TestTaskEndpoints:
    """Test suite for task endpoints."""

    def test_get_tasks_empty(self, client):
        """Test that there are no tasks by default."""
        response = client.get("/api/tasks")
        assert response.status_code == 200
        assert response.json() == []

    def test_create_task(self, client, task_payload):
        """Test creating a task."""
        response = client.post("/api/tasks", json=task_payload)
        assert response.status_code == 201

        task = response.json()
        assert task == {**task_payload, "id": "task-1", "status": "pending"}

    def test_create_task_default_priority(self, client, task_payload):
        """Test that priority defaults to medium."""
        del task_payload["priority"]
        response = client.post("/api/tasks", json=task_payload)
        assert response.status_code == 201
        assert response.json()["priority"] == "medium"

    def test_get_tasks_newest_first(self, client, task_payload):
        """Test that tasks are listed newest first."""
        client.post("/api/tasks", json=task_payload)
        client.post("/api/tasks", json={**task_payload, "title": "Second"})

        titles = [t["title"] for t in client.get("/api/tasks").json()]
        assert titles == ["Second", task_payload["title"]]

    def test_toggle_task(self, client, task_payload):
        """Test toggling a task to completed and back."""
        task_id = client.post("/api/tasks", json=task_payload).json()["id"]

        response = client.patch(f"/api/tasks/{task_id}")
        assert response.status_code == 200
        assert response.json()["status"] == "completed"

        response = client.patch(f"/api/tasks/{task_id}")
        assert response.json()["status"] == "pending"

    def test_delete_task(self, client, task_payload):
        """Test deleting a task."""
        task_id = client.post("/api/tasks", json=task_payload).json()["id"]

        response = client.delete(f"/api/tasks/{task_id}")
        assert response.status_code == 204
        assert client.get("/api/tasks").json() == []

    @pytest.mark.parametrize("method", ["patch", "delete"])
    def test_nonexistent_task(self, client, method):
        """Test that an unknown task id returns 404."""
        response = getattr(client, method)("/api/tasks/task-999")
        assert response.status_code == 404
        assert "not found" in response.json()["detail"].lower()

    @pytest.mark.parametrize("field,value", [
        ("title", ""),
        ("title", "   "),
        ("priority", "urgent"),
        ("dueDate", "tomorrow"),
    ])
    def test_create_task_validation(self, client, task_payload, field, value):
        """Test that invalid task fields return 422."""
        task_payload[field] = value
        response = client.post("/api/tasks", json=task_payload)
        assert response.status_code == 422
