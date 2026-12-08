"""
Tests for the reports API endpoints (quarterly and monthly trends).
"""
import pytest

import main


def orders_for(client, query=""):
    """Orders matching the same filters, used as the source of truth."""
    return client.get(f"/api/orders{query}").json()


class TestReportsEndpoints:
    """Test suite for /api/reports/quarterly and /api/reports/monthly-trends."""

    def test_quarterly_structure(self, client):
        """Test that quarterly reports have the expected fields and types."""
        response = client.get("/api/reports/quarterly")
        assert response.status_code == 200

        data = response.json()
        assert len(data) > 0
        for q in data:
            assert set(q) == {"quarter", "total_orders", "total_revenue", "delivered_orders",
                              "avg_order_value", "fulfillment_rate"}
            assert isinstance(q["total_orders"], int)
            assert isinstance(q["total_revenue"], (int, float))
            assert 0 <= q["fulfillment_rate"] <= 100

    def test_monthly_structure(self, client):
        """Test that monthly trends have the expected fields and are sorted by month."""
        response = client.get("/api/reports/monthly-trends")
        assert response.status_code == 200

        data = response.json()
        assert len(data) > 0
        for m in data:
            assert set(m) == {"month", "order_count", "revenue", "delivered_count"}
        months = [m["month"] for m in data]
        assert months == sorted(months)

    def test_unfiltered_totals_match_orders(self, client):
        """Test that report totals add up to the orders endpoint."""
        orders = orders_for(client)
        quarterly = client.get("/api/reports/quarterly").json()
        monthly = client.get("/api/reports/monthly-trends").json()

        assert sum(q["total_orders"] for q in quarterly) == len(orders)
        assert sum(m["order_count"] for m in monthly) == len(orders)
        expected_revenue = sum(o["total_value"] for o in orders)
        assert abs(sum(m["revenue"] for m in monthly) - expected_revenue) < 0.05

    def test_revenue_is_rounded(self, client):
        """Test that revenue values have at most 2 decimals."""
        for q in client.get("/api/reports/quarterly").json():
            assert round(q["total_revenue"], 2) == q["total_revenue"]
        for m in client.get("/api/reports/monthly-trends").json():
            assert round(m["revenue"], 2) == m["revenue"]

    @pytest.mark.parametrize("query", [
        "?warehouse=Tokyo",
        "?category=Sensors",
        "?status=Delivered",
        "?month=2025-03",
        "?month=Q2-2025",
        "?warehouse=London&category=Circuit Boards&month=Q3-2025",
    ])
    def test_filters_match_orders_endpoint(self, client, query):
        """Test that each global filter narrows the reports like it narrows orders."""
        orders = orders_for(client, query)
        quarterly = client.get(f"/api/reports/quarterly{query}").json()
        monthly = client.get(f"/api/reports/monthly-trends{query}").json()

        assert sum(q["total_orders"] for q in quarterly) == len(orders)
        assert sum(m["order_count"] for m in monthly) == len(orders)
        assert {m["month"] for m in monthly} == {o["order_date"][:7] for o in orders}

    def test_filter_all_is_ignored(self, client):
        """Test that 'all' values behave like no filter."""
        everything = client.get("/api/reports/monthly-trends").json()
        with_all = client.get(
            "/api/reports/monthly-trends?warehouse=all&category=all&status=all&month=all"
        ).json()
        assert with_all == everything

    def test_month_filter_returns_single_month(self, client):
        """Test that a month filter yields only that month."""
        monthly = client.get("/api/reports/monthly-trends?month=2025-03").json()
        assert [m["month"] for m in monthly] == ["2025-03"]

    def test_status_filter_fulfillment_rate(self, client):
        """Test that filtering on Delivered gives a 100% fulfillment rate."""
        for q in client.get("/api/reports/quarterly?status=Delivered").json():
            assert q["fulfillment_rate"] == 100.0

    def test_unknown_warehouse_returns_empty(self, client):
        """Test that a filter matching nothing returns empty lists, not an error."""
        assert client.get("/api/reports/quarterly?warehouse=Nowhere").json() == []
        assert client.get("/api/reports/monthly-trends?warehouse=Nowhere").json() == []


class TestQuarterOf:
    """Unit tests for the quarter helper (no longer limited to 2025)."""

    @pytest.mark.parametrize("date,expected", [
        ("2025-01-15T10:00:00", "Q1-2025"),
        ("2025-03-31", "Q1-2025"),
        ("2025-04-01", "Q2-2025"),
        ("2025-12-31T23:59:59", "Q4-2025"),
        ("2026-07-04", "Q3-2026"),
        ("", None),
        ("not-a-date", None),
        ("2025-13-01", None),
    ])
    def test_quarter_of(self, date, expected):
        assert main.quarter_of(date) == expected
