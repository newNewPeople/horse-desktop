import logging

from fastapi import APIRouter, Depends, HTTPException, status

from app.auth import verify_token
from app.schemas import ChatTaskRequest, ChatTaskResponse
from app.services.chat_service import run_chat

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/v1/tasks", tags=["chat"])


@router.post(
    "/chat",
    response_model=ChatTaskResponse,
    status_code=status.HTTP_200_OK,
)
async def create_chat_task(
    body: ChatTaskRequest,
    _: None = Depends(verify_token),
) -> ChatTaskResponse:
    if not body.message.strip():
        raise HTTPException(
            status_code=400,
            detail={"error": "缺少 message", "code": "INVALID_REQUEST"},
        )

    reply, token_usage, model_used = await run_chat(
        message=body.message.strip(),
        context=body.context,
    )

    logger.info("Chat completed with model %s", model_used)

    return ChatTaskResponse(
        reply=reply,
        model_used=model_used,
        token_usage=token_usage,
    )
