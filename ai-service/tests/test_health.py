from app.main import app, health_check


def test_health_check() -> None:
    result = health_check()
    assert result == {"status": "ok", "service": "pricewise-ai"}


def test_health_route_registered() -> None:
    paths = {route.path for route in app.routes}
    assert "/health" in paths
