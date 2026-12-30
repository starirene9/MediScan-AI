from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.schemas import ChatRequest, ChatResponse
from app.services import assistant_tools, chat_service, demo_service

router = APIRouter(prefix="/api/chat", tags=["chat"])


@router.post(
    "",
    response_model=ChatResponse,
    dependencies=[Depends(demo_service.limit_chat)],
)
async def clinical_chat(
    payload: ChatRequest, db: Session = Depends(get_db)
) -> ChatResponse:
    return await chat_service.chat(db, payload)


@router.post("/tools")
async def study_lookup(
    payload: assistant_tools.Lookup, request: Request, db: Session = Depends(get_db)
):
    if payload.action == "auto":
        demo_service.limit_chat(request)
    result=await assistant_tools.answer(db, payload)
    request.state.tool=("Auto" if payload.action=="auto" else "Direct")+" · "+result["action"]
    return result
