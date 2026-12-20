"""FastAPI application and API router construction."""
import logging
from fastapi import FastAPI, APIRouter

app = FastAPI(title="Skylens-Yemen API")
api_router = APIRouter(prefix="/api")
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("skylens-yemen")
