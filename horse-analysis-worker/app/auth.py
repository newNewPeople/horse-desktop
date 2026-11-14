from fastapi import HTTPException, Security
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config import get_settings

security = HTTPBearer()


def verify_token(
    credentials: HTTPAuthorizationCredentials = Security(security),
) -> None:
    settings = get_settings()
    expected = settings["internal_service_token"]
    if not expected:
        raise HTTPException(status_code=500, detail="INTERNAL_SERVICE_TOKEN 未配置")
    if credentials.credentials != expected:
        raise HTTPException(status_code=401, detail="Unauthorized")
