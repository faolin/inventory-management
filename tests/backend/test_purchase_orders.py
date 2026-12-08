"""
Tests for purchase order API endpoints.
"""
import itertools

import pytest

import main


@pytest.fixture(autouse=True)
def reset_purchase_orders():
    """Clear in-memory purchase orders so each test starts empty."""
    main.purchase_orders.clear()
    main._purchase_order_sequence = itertools.count(1)
    yield
    main.purchase_orders.clear()


@pytest.fixture
def backlog_item(client):
    """The first backlog item."""
    return client.get("/api/backlog").json()[0]


@pytest.fixture
def po_payload(backlog_item):
    """A valid purchase order request for the first backlog item."""
    return {
        "backlog_item_id": backlog_item["id"],
        "supplier_name": "Acme Supply",
        "quantity": 350,
        "unit_cost": 12.5,
        "expected_delivery_date": "2026-12-20",
        "notes": "Rush",
    }


class TestPurchaseOrderEndpoints:
    """Test suite for purchase order endpoints."""

    def test_backlog_without_purchase_orders(self, client):
        """Test that backlog items report no purchase order by default."""
        response = client.get("/api/backlog")
        assert response.status_code == 200

        for item in response.json():
            assert item["has_purchase_order"] is False
            assert item["purchase_order_id"] is None

    def test_create_purchase_order(self, client, po_payload):
        """Test creating a purchase order."""
        response = client.post("/api/purchase-orders", json=po_payload)
        assert response.status_code == 201

        po = response.json()
        assert po["id"] == "PO-0001"
        assert po["status"] == "Pending"
        assert "T" in po["created_date"]
        for field in ("backlog_item_id", "supplier_name", "quantity", "unit_cost",
                      "expected_delivery_date", "notes"):
            assert po[field] == po_payload[field]

    def test_create_purchase_order_trims_supplier(self, client, po_payload):
        """Test that the supplier name is stored without surrounding spaces."""
        po_payload["supplier_name"] = "  Acme Supply  "
        response = client.post("/api/purchase-orders", json=po_payload)
        assert response.status_code == 201
        assert response.json()["supplier_name"] == "Acme Supply"

    def test_backlog_links_created_purchase_order(self, client, po_payload, backlog_item):
        """Test that the backlog reports the purchase order once created."""
        po = client.post("/api/purchase-orders", json=po_payload).json()

        items = {i["id"]: i for i in client.get("/api/backlog").json()}
        assert items[backlog_item["id"]]["has_purchase_order"] is True
        assert items[backlog_item["id"]]["purchase_order_id"] == po["id"]

        others = [i for i in items.values() if i["id"] != backlog_item["id"]]
        assert all(i["purchase_order_id"] is None for i in others)

    def test_get_purchase_order_by_backlog_item(self, client, po_payload, backlog_item):
        """Test getting the purchase order for a backlog item."""
        created = client.post("/api/purchase-orders", json=po_payload).json()

        response = client.get(f"/api/purchase-orders/{backlog_item['id']}")
        assert response.status_code == 200
        assert response.json() == created

    def test_get_nonexistent_purchase_order(self, client, backlog_item):
        """Test getting a purchase order for an item that has none."""
        response = client.get(f"/api/purchase-orders/{backlog_item['id']}")
        assert response.status_code == 404
        assert "detail" in response.json()

    def test_create_duplicate_purchase_order(self, client, po_payload):
        """Test that a second purchase order for the same item is rejected."""
        assert client.post("/api/purchase-orders", json=po_payload).status_code == 201

        response = client.post("/api/purchase-orders", json=po_payload)
        assert response.status_code == 409
        assert "already exists" in response.json()["detail"]

    def test_create_purchase_order_unknown_backlog_item(self, client, po_payload):
        """Test that an unknown backlog item is rejected."""
        po_payload["backlog_item_id"] = "nonexistent-999"
        response = client.post("/api/purchase-orders", json=po_payload)
        assert response.status_code == 404
        assert "not found" in response.json()["detail"].lower()

    @pytest.mark.parametrize("field,value", [
        ("quantity", 0),
        ("unit_cost", 0),
        ("supplier_name", ""),
        ("supplier_name", "   "),
        ("expected_delivery_date", "20/12/2026"),
    ])
    def test_create_purchase_order_validation(self, client, po_payload, field, value):
        """Test that invalid purchase order fields return 422."""
        po_payload[field] = value
        response = client.post("/api/purchase-orders", json=po_payload)
        assert response.status_code == 422
