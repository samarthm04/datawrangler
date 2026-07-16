from __future__ import annotations
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

load_dotenv()

from db.database import create_tables
from routes import transform, analyse, session, export


@asynccontextmanager
async def lifespan(app: FastAPI):
    await create_tables()
    yield


app = FastAPI(
    title="DataWrangler API",
    version="1.0.0",
    description="AI-Powered Data Wrangling System — Phase 2 backend",
    lifespan=lifespan,
)

cors_origins_raw = os.getenv("CORS_ORIGIN", "*")
cors_origins = [o.strip() for o in cors_origins_raw.split(",")]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(transform.router, prefix="/api/v1")
app.include_router(analyse.router, prefix="/api/v1")
app.include_router(session.router, prefix="/api/v1")
app.include_router(export.router, prefix="/api/v1")


@app.get("/")
async def root():
    return {"status": "ok", "service": "DataWrangler API", "version": "1.0.0"}
