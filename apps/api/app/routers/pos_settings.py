from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.deps import get_current_employee
from app.models import Employee, PosSetting
from app.schemas import PosSettingOut, PosSettingUpdate

router = APIRouter(prefix="/pos-settings", tags=["pos-settings"])


def get_or_create_setting(db: Session, shop_id: str) -> PosSetting:
    setting = db.scalar(select(PosSetting).where(PosSetting.shop_id == shop_id))
    if setting is None:
        setting = PosSetting(shop_id=shop_id, allow_cash_refund=False)
        db.add(setting)
        db.commit()
        db.refresh(setting)
    return setting


@router.get("", response_model=PosSettingOut)
def read_settings(
    shop_id: str = Query("s1"),
    db: Session = Depends(get_db),
    employee: Employee = Depends(get_current_employee),
):
    if employee.shop_id != shop_id:
        raise HTTPException(status_code=403, detail="Cross-shop access denied")
    return get_or_create_setting(db, shop_id)


@router.put("", response_model=PosSettingOut)
def update_settings(
    payload: PosSettingUpdate,
    shop_id: str = Query("s1"),
    db: Session = Depends(get_db),
    employee: Employee = Depends(get_current_employee),
):
    if employee.shop_id != shop_id:
        raise HTTPException(status_code=403, detail="Cross-shop access denied")
    if "settings.manage" not in (employee.permissions or []):
        raise HTTPException(
            status_code=403, detail="Missing permission: settings.manage"
        )
    setting = get_or_create_setting(db, shop_id)
    setting.allow_cash_refund = payload.allow_cash_refund
    db.commit()
    db.refresh(setting)
    return setting
