from fastapi.testclient import TestClient

from backend.main import app

client = TestClient(app)


def test_upload_returns_the_file_names():
    response = client.post("/api/upload", files={"file": ("notes.txt", b"hello")})
    assert response.status_code == 200
    assert response.json() == {"files": ["notes.txt"]}
