import random
import tempfile
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from python_multipart import create_form_parser

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET", "OPTIONS"],
    allow_headers=["Content-Type"],
)


@app.get("/api/random")
def get_random():
    try:
        return {"number": random.randint(1, 100)}
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})


# INTENTIONALLY VULNERABLE, for testing the remediation platform. Do not deploy.
# python-multipart before 0.0.22 writes a file uploaded with an absolute name outside
# UPLOAD_DIR when UPLOAD_KEEP_FILENAME is on (GHSA-wp53-j4wj-2cfg, CVE-2026-24486).
UPLOAD_CONFIG = {
    "UPLOAD_DIR": tempfile.gettempdirb(),
    "UPLOAD_KEEP_FILENAME": True,
}


# Left out of the API description: it is a test fixture, not part of the service.
@app.post("/api/upload", include_in_schema=False)
async def upload(request: Request):
    names: list[str] = []

    def on_file(file):
        names.append((file.file_name or b"").decode(errors="replace"))

    parser = create_form_parser(
        {"Content-Type": request.headers.get("content-type", "").encode("latin-1")},
        lambda field: None,
        on_file,
        config=UPLOAD_CONFIG,
    )
    parser.write(await request.body())
    parser.finalize()
    return {"files": names}
