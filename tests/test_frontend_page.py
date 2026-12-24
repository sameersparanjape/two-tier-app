"""Unit tests of the page and the proxy settings the front end is served with."""

import re
from pathlib import Path

PAGE = Path("frontend/index.html").read_text()
SCRIPT = Path("frontend/app.js").read_text()


def test_the_page_has_every_element_the_script_reads():
    wanted = set(re.findall(r"getElementById\('([^']+)'\)", SCRIPT))
    assert wanted == {"number", "loading", "error", "refresh"}
    for name in wanted:
        assert len(re.findall(rf'id="{name}"', PAGE)) == 1, name


def test_the_spinner_and_the_error_start_hidden():
    for name in ("loading", "error"):
        tag = re.search(rf'<[^>]*id="{name}"[^>]*>', PAGE).group(0)
        assert "d-none" in tag, name


def test_the_button_asks_for_a_new_number():
    button = re.search(r'<button[^>]*id="refresh"[^>]*>', PAGE).group(0)
    assert 'onclick="fetchNumber()"' in button
    assert "function fetchNumber" in SCRIPT


def test_the_script_is_loaded_after_the_elements_it_reads():
    assert PAGE.count('<script src="app.js"></script>') == 1
    assert PAGE.index('id="refresh"') < PAGE.index('<script src="app.js">')


def test_the_error_and_the_spinner_are_announced_to_screen_readers():
    assert 'id="error" class="alert alert-danger d-none" role="alert"' in PAGE
    assert 'role="status"' in PAGE and "visually-hidden" in PAGE


def test_the_local_proxy_sends_api_requests_to_the_backend():
    conf = Path("frontend/nginx.conf").read_text()
    block = re.search(r"location /api/ \{([^}]*)\}", conf)
    assert block and "proxy_pass http://backend:8000;" in block.group(1)


def test_both_proxies_serve_the_page_on_port_80():
    for name in ("frontend/nginx.conf", "frontend/nginx.prod.conf"):
        conf = Path(name).read_text()
        assert "listen 80;" in conf and "index index.html;" in conf, name
