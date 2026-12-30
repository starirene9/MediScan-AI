"""Optional single-workspace gate for same-origin review deployments."""

from secrets import compare_digest
from fastapi import HTTPException
from fastapi.responses import JSONResponse
from fastapi.security import HTTPBasic
from app.config import settings

basic = HTTPBasic(auto_error=False)


async def access(request, call_next):
    path = request.url.path
    if settings.private_workspace and path not in {"/api/health", "/api/ready"}:
        password = settings.workspace_password
        if len(password.strip()) < 16:
            return JSONResponse({"detail": "Private workspace not configured"}, 503)
        if request.method not in {"HEAD", "GET", "OPTIONS"}:
            origin = request.headers.get("origin")
            if (
                origin and origin != str(request.base_url).rstrip("/")
            ) or request.headers.get("sec-fetch-site") in {"cross-site", "same-site"}:
                return JSONResponse({"detail": "Same origin required"}, 403)
        try:
            creds = await basic(request)
        except HTTPException:
            creds = None
        if (
            not creds
            or creds.username != "reviewer"
            or not compare_digest(creds.password.encode(), password.encode())
        ):
            return JSONResponse(
                {"detail": "Workspace authentication required"},
                401,
                headers={"WWW-Authenticate": 'Basic realm="MediScan"'},
            )
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["X-Frame-Options"] = "DENY"
    if path.startswith(("/api/", "/uploads/")):
        response.headers["Cache-Control"] = "no-store"
    return response
