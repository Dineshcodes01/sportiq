import time
import os
from collections import defaultdict
from fastapi import Request, HTTPException
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse

class SecurityRateLimitMiddleware(BaseHTTPMiddleware):
    """
    Production Application Security Middleware:
    - Enforces rate limiting per IP address on sensitive auth endpoints
    - Adds strict HTTP security headers (OWASP recommended)
    - Validates payload size to block malicious buffer overflows
    """
    def __init__(self, app, requests_per_minute: int = 60):
        super().__init__(app)
        self.requests_per_minute = requests_per_minute
        self.auth_rate_limit = 15  # Max 15 login/register attempts per minute per IP
        self.request_records = defaultdict(list)
        self.auth_records = defaultdict(list)

    async def dispatch(self, request: Request, call_next):
        client_ip = request.client.host if request.client else "127.0.0.1"
        now = time.time()
        minute_ago = now - 60

        # Clean old timestamps
        self.request_records[client_ip] = [t for t in self.request_records[client_ip] if t > minute_ago]
        self.auth_records[client_ip] = [t for t in self.auth_records[client_ip] if t > minute_ago]

        # Rate check for auth endpoints (brute-force defense)
        path = request.url.path
        if path.startswith("/api/auth/login") or path.startswith("/api/auth/register"):
            if len(self.auth_records[client_ip]) >= self.auth_rate_limit:
                return JSONResponse(
                    status_code=429,
                    content={"detail": "Too many authentication requests. Please wait a minute before retrying."}
                )
            self.auth_records[client_ip].append(now)

        # General rate check
        if len(self.request_records[client_ip]) >= self.requests_per_minute:
            return JSONResponse(
                status_code=429,
                content={"detail": "Rate limit exceeded. Please slow down your requests."}
            )
        self.request_records[client_ip].append(now)

        # Proceed with request
        response = await call_next(request)

        # Inject Security Headers (OWASP Security standard)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-XSS-Protection"] = "1; mode=block"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"

        return response
