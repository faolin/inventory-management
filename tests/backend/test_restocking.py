"""
Tests for restocking API endpoints.
"""
import itertools
from datetime import datetime

import pytest

import main


@pytest.fixture(autouse=True)
def reset_restocking_orders():
    """Clear in-memory restocking orders so each test starts empty."""
    main.restocking_orders.clear()
    main._restocking_sequence = itertools.count(1)
    yield
    main.restocking_orders.clear()


@pytest.fixture
def forecasts_by_sku(client):
    """Demand forecasts keyed by SKU."""
    response = client.get("/api/demand")
    return {f["item_sku"]: f for f in response.json()}


class TestDemandPricingFields:
    """Test the pricing fields added to demand forecasts for restocking."""

    def test_demand_forecast_pricing_types(self, client):
        """Test that every forecast has a positive unit cost and lead time."""
        response = client.get("/api/demand")
        assert response.status_code == 200

        data = response.json()
        assert len(data) > 0

        for forecast in data:
            assert isinstance(forecast["unit_cost"], (int, float))
            assert isinstance(forecast["lead_time_days"], int)
            assert forecast["unit_cost"] > 0
            assert forecast["lead_time_days"] > 0


class TestRestockingOrderEndpoints:
    """Test suite for restocking order endpoints."""

    def test_get_all_restocking_orders_empty(self, client):
        """Test that there are no restocking orders initially."""
        response = client.get("/api/restocking-orders")
        assert response.status_code == 200
        assert response.json() == []

    def test_create_restocking_order(self, client, forecasts_by_sku):
        """Test submitting a valid restocking order."""
        payload = {
            "budget": 50000,
            "items": [
                {"sku": "WDG-001", "quantity": 100},
                {"sku": "FLT-405", "quantity": 200},
            ],
        }
        response = client.post("/api/restocking-orders", json=payload)
        assert response.status_code == 201

        order = response.json()
        assert order["order_number"] == "RST-0001"
        assert order["status"] == "Submitted"
        assert order["budget"] == 50000
        assert len(order["items"]) == 2

        for item in order["items"]:
            assert "sku" in item
            assert "name" in item
            assert "quantity" in item
            assert "unit_cost" in item
            assert "lead_time_days" in item
            assert "line_total" in item

    def test_restocking_order_total_calculation(self, client, forecasts_by_sku):
        """Test that totals use server-side prices."""
        payload = {
            "budget": 50000,
            "items": [
                {"sku": "WDG-001", "quantity": 100},
                {"sku": "FLT-405", "quantity": 200},
            ],
        }
        order = client.post("/api/restocking-orders", json=payload).json()

        expected = (
            100 * forecasts_by_sku["WDG-001"]["unit_cost"]
            + 200 * forecasts_by_sku["FLT-405"]["unit_cost"]
        )
        assert abs(order["total_cost"] - expected) < 0.01

        for item in order["items"]:
            forecast = forecasts_by_sku[item["sku"]]
            assert item["unit_cost"] == forecast["unit_cost"]
            assert item["name"] == forecast["item_name"]
            assert abs(item["line_total"] - item["quantity"] * item["unit_cost"]) < 0.01

    def test_restocking_order_client_prices_ignored(self, client, forecasts_by_sku):
        """Test that a unit_cost sent by the client is not used."""
        payload = {
            "budget": 50000,
            "items": [{"sku": "WDG-001", "quantity": 10, "unit_cost": 0.01}],
        }
        order = client.post("/api/restocking-orders", json=payload).json()
        assert order["items"][0]["unit_cost"] == forecasts_by_sku["WDG-001"]["unit_cost"]

    def test_restocking_order_lead_time_calculation(self, client, forecasts_by_sku):
        """Test that order lead time is the longest item lead time."""
        payload = {
            "budget": 100000,
            "items": [
                {"sku": "FLT-405", "quantity": 10},
                {"sku": "CTL-330", "quantity": 10},
            ],
        }
        order = client.post("/api/restocking-orders", json=payload).json()

        expected_lead = max(
            forecasts_by_sku["FLT-405"]["lead_time_days"],
            forecasts_by_sku["CTL-330"]["lead_time_days"],
        )
        assert order["lead_time_days"] == expected_lead

        submitted = datetime.fromisoformat(order["submitted_date"])
        expected_delivery = datetime.fromisoformat(order["expected_delivery"])
        assert (expected_delivery - submitted).days == expected_lead

    def test_restocking_orders_listed_newest_first(self, client):
        """Test that submitted orders appear in GET, newest first."""
        for qty in (1, 2):
            payload = {"budget": 10000, "items": [{"sku": "GSK-203", "quantity": qty}]}
            assert client.post("/api/restocking-orders", json=payload).status_code == 201

        response = client.get("/api/restocking-orders")
        assert response.status_code == 200

        data = response.json()
        assert [o["order_number"] for o in data] == ["RST-0002", "RST-0001"]

    def test_restocking_order_over_budget(self, client):
        """Test that an order exceeding the budget is rejected."""
        payload = {"budget": 100, "items": [{"sku": "MTR-304", "quantity": 10}]}
        response = client.post("/api/restocking-orders", json=payload)
        assert response.status_code == 400
        assert "exceeds budget" in response.json()["detail"].lower()
        assert client.get("/api/restocking-orders").json() == []

    def test_restocking_order_unknown_sku(self, client):
        """Test that an unknown SKU is rejected."""
        payload = {"budget": 1000, "items": [{"sku": "NOPE-999", "quantity": 1}]}
        response = client.post("/api/restocking-orders", json=payload)
        assert response.status_code == 400
        assert "unknown sku" in response.json()["detail"].lower()

    @pytest.mark.parametrize("payload", [
        {"budget": 1000, "items": []},
        {"budget": 1000, "items": [{"sku": "WDG-001", "quantity": 0}]},
        {"budget": 0, "items": [{"sku": "WDG-001", "quantity": 1}]},
        {"items": [{"sku": "WDG-001", "quantity": 1}]},
        {"budget": 1000, "items": [
            {"sku": "WDG-001", "quantity": 1},
            {"sku": "WDG-001", "quantity": 2},
        ]},
    ])
    def test_restocking_order_validation_errors(self, client, payload):
        """Test that invalid payloads return 422."""
        response = client.post("/api/restocking-orders", json=payload)
        assert response.status_code == 422
