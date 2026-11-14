import logging

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status

from app.auth import verify_token
from app.db.supabase_client import get_analysis_status
from app.schemas import AnalyzeTaskRequest, AnalyzeTaskResponse
from app.services.analyzer import run_analysis

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/v1/tasks", tags=["tasks"])


@router.post(
    "/analyze",
    response_model=AnalyzeTaskResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
async def create_analyze_task(
    body: AnalyzeTaskRequest,
    background_tasks: BackgroundTasks,
    _: None = Depends(verify_token),
) -> AnalyzeTaskResponse:
    if not body.video_key:
        raise HTTPException(
            status_code=400,
            detail={"error": "缺少 video_key", "code": "INVALID_REQUEST"},
        )

    current_status = get_analysis_status(body.analysis_id)
    if current_status is None:
        raise HTTPException(
            status_code=404,
            detail={"error": "分析记录不存在", "code": "ANALYSIS_NOT_FOUND"},
        )
    if current_status not in ("pending", "processing"):
        raise HTTPException(
            status_code=409,
            detail={
                "error": "任务状态不允许执行",
                "code": "TASK_ALREADY_RUNNING",
                "analysis_id": body.analysis_id,
            },
        )

    recording_dict = body.recording.model_dump() if body.recording else None
    horse_dict = body.horse.model_dump() if body.horse else None

    background_tasks.add_task(
        run_analysis,
        body.analysis_id,
        body.analysis_type,
        body.video_key,
        recording_dict,
        horse_dict,
    )

    logger.info(
        "Accepted analysis task %s for recording %s",
        body.analysis_id,
        body.recording_id,
    )

    return AnalyzeTaskResponse(
        accepted=True,
        analysis_id=body.analysis_id,
        status="processing",
    )
