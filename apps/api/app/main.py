from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.db import SessionLocal, engine
from app.routers import (
    assisted_orders,
    auth,
    catalog,
    customers,
    imports,
    inventory,
    ops,
    pos_returns,
    pos_sales,
    pos_settings,
    products,
    sellers,
    shops,
    staff,
)
from app.schema_sync import ensure_schema
from app.seed import seed_database


@asynccontextmanager
async def lifespan(app: FastAPI):
    if settings.auto_create_tables:
        # create_all + add any columns that were added to the models later.
        ensure_schema(engine)
    if settings.seed_demo:
        with SessionLocal() as db:
            seed_database(db)
    yield


app = FastAPI(
    title="ShopKid API",
    version="0.1.0",
    description="Marketplace + POS backend (products, per-shop CRM, staff, assisted orders).",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_origin_regex=settings.cors_origin_regex or None,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

api_prefix = "/api/v1"
app.include_router(shops.router, prefix=api_prefix)
app.include_router(products.router, prefix=api_prefix)
app.include_router(customers.router, prefix=api_prefix)
app.include_router(auth.router, prefix=api_prefix)
app.include_router(staff.router, prefix=api_prefix)
app.include_router(imports.router, prefix=api_prefix)
app.include_router(assisted_orders.router, prefix=api_prefix)
app.include_router(pos_sales.router, prefix=api_prefix)
app.include_router(pos_returns.router, prefix=api_prefix)
app.include_router(pos_settings.router, prefix=api_prefix)
app.include_router(ops.router, prefix=api_prefix)
app.include_router(sellers.router, prefix=api_prefix)
app.include_router(catalog.router, prefix=api_prefix)
app.include_router(inventory.router, prefix=api_prefix)


@app.get("/health")
def health():
    return {"status": "ok"}
