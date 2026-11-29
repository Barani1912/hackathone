from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.api.v1.endpoints import router as api_v1_router
import time
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("api_gateway")

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Doctor-Patient Voice Communication API (Tamil <-> English) with Clinical Verification"
)

# CORS Middleware (Allows Flutter Android app connections)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Zero PHI Retention Logging Middleware
@app.middleware("http")
async def zero_phi_logging_middleware(request: Request, call_next):
    start_time = time.time()
    response = await call_next(request)
    duration_ms = round((time.time() - start_time) * 1000, 2)
    
    # Audit log format: Strict timestamp, method, path, status, latency
    # NEVER logs request body, patient speech, transcripts, or medical details
    logger.info(
        f"METHOD={request.method} PATH={request.url.path} "
        f"STATUS={response.status_code} LATENCY_MS={duration_ms}"
    )
    if request.url.path == "/" or request.url.path.startswith("/static/"):
        response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate"
        response.headers["Pragma"] = "no-cache"
        response.headers["Expires"] = "0"
    return response

from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pathlib import Path
from app.core.config import settings as app_settings

# Static Files & Predefined Audio Assets
static_dir = Path(__file__).resolve().parent / "static"
static_assets_dir = static_dir / "assets"
repo_frontend_assets = app_settings.BASE_DIR.parent / "frontend" / "assets"
resolved_assets_dir = static_assets_dir if static_assets_dir.exists() else repo_frontend_assets

# Include API v1 Routes
app.include_router(api_v1_router, prefix=settings.API_V1_PREFIX)

app.mount("/static", StaticFiles(directory=str(static_dir)), name="static")
if resolved_assets_dir.exists():
    app.mount("/assets", StaticFiles(directory=str(resolved_assets_dir)), name="assets")

@app.get("/")
async def root():
    return FileResponse(
        static_dir / "index.html",
        headers={"Cache-Control": "no-cache"},
    )

@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
