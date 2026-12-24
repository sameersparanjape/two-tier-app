"""Unit tests of backend/main.py: the one route, its error path and the CORS policy."""

import pytest
from fastapi.testclient import TestClient

from backend import main

client = TestClient(main.app)
ORIGIN = {"Origin": "http://example.test"}


def preflight(method: str, headers: str | None = None):
    asked = {**ORIGIN, "Access-Control-Request-Method": method}
    if headers:
        asked["Access-Control-Request-Headers"] = headers
    return client.options("/api/random", headers=asked)


def test_the_number_is_drawn_between_1_and_100(monkeypatch):
    asked = []

    def draw(low, high):
        asked.append((low, high))
        return 42

    monkeypatch.setattr(main.random, "randint", draw)
    response = client.get("/api/random")
    assert response.status_code == 200
    assert response.json() == {"number": 42}
    assert asked == [(1, 100)]


@pytest.mark.parametrize("drawn", [1, 100])
def test_both_ends_of_the_range_are_returned(monkeypatch, drawn):
    monkeypatch.setattr(main.random, "randint", lambda low, high: drawn)
    assert client.get("/api/random").json() == {"number": drawn}


def test_the_function_returns_only_the_number():
    answer = main.get_random()
    assert set(answer) == {"number"}
    assert isinstance(answer["number"], int) and 1 <= answer["number"] <= 100


def test_a_failure_is_answered_as_500_with_the_reason(monkeypatch):
    def broken(low, high):
        raise RuntimeError("no entropy")

    monkeypatch.setattr(main.random, "randint", broken)
    response = client.get("/api/random")
    assert response.status_code == 500
    assert response.headers["content-type"] == "application/json"
    assert response.json() == {"error": "no entropy"}


def test_numbers_vary_between_calls():
    assert len({client.get("/api/random").json()["number"] for _ in range(200)}) > 1


@pytest.mark.parametrize("method", ["post", "put", "patch", "delete"])
def test_only_get_is_served(method):
    assert getattr(client, method)("/api/random").status_code == 405


@pytest.mark.parametrize("path", ["/", "/api", "/api/random/", "/api/random/1", "/random"])
def test_no_other_path_returns_a_number(path):
    response = client.get(path, follow_redirects=False)
    assert response.status_code != 200


def test_any_origin_may_read_the_number():
    response = client.get("/api/random", headers=ORIGIN)
    assert response.headers["access-control-allow-origin"] == "*"


def test_no_cors_header_without_an_origin():
    assert "access-control-allow-origin" not in client.get("/api/random").headers


def test_a_preflight_for_get_is_allowed():
    response = preflight("GET", "Content-Type")
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "*"
    allowed = {m.strip() for m in response.headers["access-control-allow-methods"].split(",")}
    assert allowed == {"GET", "OPTIONS"}
    assert "content-type" in response.headers["access-control-allow-headers"].lower()


@pytest.mark.parametrize("method", ["POST", "PUT", "DELETE"])
def test_a_preflight_for_a_method_that_changes_something_is_refused(method):
    assert preflight(method).status_code == 400


def test_a_preflight_for_a_header_that_is_not_allowed_is_refused():
    assert preflight("GET", "X-Api-Key").status_code == 400


def test_the_api_documents_one_operation():
    paths = client.get("/openapi.json").json()["paths"]
    assert {path: sorted(item) for path, item in paths.items()} == {"/api/random": ["get"]}
