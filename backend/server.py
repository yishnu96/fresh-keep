from fastapi import FastAPI, APIRouter, HTTPException, Request, UploadFile, File, Form, Depends
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import uuid
import base64
import tempfile
import json
import re
import httpx
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime, timezone, timedelta

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


# ═══════════════════════════════════════════
# DATABASE INDEXES — run once on startup
# ═══════════════════════════════════════════
@app.on_event("startup")
async def create_indexes():
    # Users
    await db.users.create_index("user_id", unique=True)
    await db.users.create_index("email", unique=True)
    # Households
    await db.households.create_index("household_id", unique=True)
    await db.households.create_index("invite_code", unique=True)
    # Pantry Items
    await db.pantry_items.create_index("item_id", unique=True)
    await db.pantry_items.create_index("household_id")
    await db.pantry_items.create_index([("household_id", 1), ("status", 1)])
    await db.pantry_items.create_index([("household_id", 1), ("category", 1)])
    await db.pantry_items.create_index([("household_id", 1), ("name", 1)])
    # Shopping List
    await db.shopping_list.create_index("shop_id", unique=True)
    await db.shopping_list.create_index("household_id")
    # Activity Logs
    await db.activity_logs.create_index("log_id", unique=True)
    await db.activity_logs.create_index([("household_id", 1), ("created_at", -1)])
    # Sessions
    await db.user_sessions.create_index("session_token", unique=True)
    await db.user_sessions.create_index("user_id")
    # Master Grocery Items
    await db.master_grocery_items.create_index("master_id", unique=True)
    await db.master_grocery_items.create_index("primary_name")
    await db.master_grocery_items.create_index("alternative_names")
    logger.info("Database indexes created successfully")


# ═══════════════════════════════════════════
# AUTH HELPERS
# ═══════════════════════════════════════════
import bcrypt
import jwt

JWT_SECRET = os.environ.get("JWT_SECRET", "freshkeep-secret-key-change-in-prod")
JWT_ALGORITHM = "HS256"
JWT_EXPIRY_DAYS = 7


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode(), hashed.encode())


def create_jwt(user_id: str) -> str:
    payload = {
        "user_id": user_id,
        "exp": datetime.now(timezone.utc) + timedelta(days=JWT_EXPIRY_DAYS),
        "iat": datetime.now(timezone.utc),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


async def get_current_user(request: Request) -> dict:
    token = None
    auth_header = request.headers.get("Authorization")
    if auth_header and auth_header.startswith("Bearer "):
        token = auth_header.split(" ")[1]
    if not token:
        token = request.cookies.get("session_token")
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    # Check session token (Google OAuth)
    session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if session:
        expires_at = session.get("expires_at")
        if isinstance(expires_at, str):
            expires_at = datetime.fromisoformat(expires_at)
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at < datetime.now(timezone.utc):
            raise HTTPException(status_code=401, detail="Session expired")
        user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    # Try JWT
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user = await db.users.find_one({"user_id": payload["user_id"]}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")


def clean_user(user: dict) -> dict:
    """Remove sensitive fields from user dict"""
    return {k: v for k, v in user.items() if k not in ("password_hash", "_id")}


# ═══════════════════════════════════════════
# PYDANTIC MODELS (PRD Data Model)
# ═══════════════════════════════════════════

class RegisterRequest(BaseModel):
    name: str
    email: str
    password: str

class LoginRequest(BaseModel):
    email: str
    password: str

class OnboardingRequest(BaseModel):
    dietary_preference: str = "veg"
    location_city: Optional[str] = None
    location_country: Optional[str] = None
    adults_count: int = 1
    children_count: int = 0
    children_ages: List[int] = []
    veggie_storage: str = "fridge"
    household_name: Optional[str] = None

class HouseholdCreate(BaseModel):
    name: str

class HouseholdJoin(BaseModel):
    invite_code: str

class PantryItemCreate(BaseModel):
    name: str
    quantity: Optional[float] = 1
    unit: Optional[str] = "pieces"
    category: Optional[str] = "Other"
    storage_location: Optional[str] = "pantry"
    purchase_date: Optional[str] = None
    expiry_date: Optional[str] = None
    shelf_life_days: Optional[int] = None
    is_essential: bool = False
    notes: Optional[str] = None
    cost: Optional[float] = None

class PantryItemUpdate(BaseModel):
    name: Optional[str] = None
    quantity: Optional[float] = None
    unit: Optional[str] = None
    category: Optional[str] = None
    storage_location: Optional[str] = None
    expiry_date: Optional[str] = None
    shelf_life_days: Optional[int] = None
    is_essential: Optional[bool] = None
    notes: Optional[str] = None
    status: Optional[str] = None
    cost: Optional[float] = None

class ShoppingItemCreate(BaseModel):
    name: str
    quantity: Optional[float] = 1
    unit: Optional[str] = "pieces"
    category: Optional[str] = "Other"

class ShoppingItemUpdate(BaseModel):
    is_checked: Optional[bool] = None
    quantity: Optional[float] = None
    unit: Optional[str] = None


# ═══════════════════════════════════════════
# CATEGORIES & CONSTANTS
# ═══════════════════════════════════════════

CATEGORIES = [
    "Grains & Pulses", "Dairy", "Fruits", "Vegetables",
    "Spices & Condiments", "Oils & Ghee", "Snacks & Packaged Food",
    "Beverages", "Meat & Seafood", "Eggs", "Frozen Items", "Cooked Food", "Other"
]

DEFAULT_SHELF_LIFE = {
    "Grains & Pulses": 180, "Dairy": 7, "Fruits": 5, "Vegetables": 5,
    "Spices & Condiments": 365, "Oils & Ghee": 180, "Snacks & Packaged Food": 90,
    "Beverages": 30, "Meat & Seafood": 3, "Eggs": 21, "Frozen Items": 90,
    "Cooked Food": 1, "Other": 30,
}

# ═══════════════════════════════════════════
# MASTER GROCERY DATABASE
# ═══════════════════════════════════════════

async def upsert_master_item(name: str, category: str, unit: str, shelf_life_days: Optional[int], is_veg: bool, storage: str):
    """Add or update item in the master grocery database. Builds organically from user inputs."""
    normalized = name.strip().title()
    existing = await db.master_grocery_items.find_one(
        {"primary_name": {"$regex": f"^{re.escape(normalized)}$", "$options": "i"}},
        {"_id": 0}
    )
    if existing:
        # Update count and average shelf life
        update = {"$inc": {"added_by_count": 1}}
        if shelf_life_days and existing.get("avg_shelf_life_days"):
            count = existing.get("added_by_count", 1)
            new_avg = ((existing["avg_shelf_life_days"] * count) + shelf_life_days) / (count + 1)
            update["$set"] = {"avg_shelf_life_days": round(new_avg), "updated_at": datetime.now(timezone.utc).isoformat()}
        await db.master_grocery_items.update_one({"master_id": existing["master_id"]}, update)
        return existing["master_id"]
    else:
        master_id = f"master_{uuid.uuid4().hex[:12]}"
        item = {
            "master_id": master_id,
            "primary_name": normalized,
            "alternative_names": [normalized.lower()],
            "category": category,
            "avg_shelf_life_days": shelf_life_days or DEFAULT_SHELF_LIFE.get(category, 30),
            "common_units": [unit],
            "is_veg": is_veg,
            "default_storage": storage,
            "added_by_count": 1,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }
        await db.master_grocery_items.insert_one(item)
        return master_id


async def find_master_item(name: str) -> Optional[dict]:
    """Fuzzy match against master grocery database."""
    normalized = name.strip()
    item = await db.master_grocery_items.find_one(
        {"$or": [
            {"primary_name": {"$regex": f"^{re.escape(normalized)}$", "$options": "i"}},
            {"alternative_names": {"$regex": f"^{re.escape(normalized)}$", "$options": "i"}},
        ]},
        {"_id": 0}
    )
    return item


@api_router.get("/master-items")
async def search_master_items(q: str = ""):
    """Search master grocery database for autocomplete suggestions."""
    if not q or len(q) < 2:
        items = await db.master_grocery_items.find({}, {"_id": 0}).sort("added_by_count", -1).limit(20).to_list(20)
        return items
    items = await db.master_grocery_items.find(
        {"$or": [
            {"primary_name": {"$regex": re.escape(q), "$options": "i"}},
            {"alternative_names": {"$regex": re.escape(q), "$options": "i"}},
        ]},
        {"_id": 0}
    ).sort("added_by_count", -1).limit(20).to_list(20)
    return items


# ═══════════════════════════════════════════
# EXPIRY STATUS COMPUTATION
# ═══════════════════════════════════════════

def compute_status(purchase_date_str: Optional[str], expiry_date_str: Optional[str]) -> str:
    if not expiry_date_str:
        return "active"
    try:
        expiry = datetime.fromisoformat(expiry_date_str)
        if expiry.tzinfo is None:
            expiry = expiry.replace(tzinfo=timezone.utc)
    except Exception:
        return "active"
    now = datetime.now(timezone.utc)
    if now > expiry:
        return "expired"
    if purchase_date_str:
        try:
            purchase = datetime.fromisoformat(purchase_date_str)
            if purchase.tzinfo is None:
                purchase = purchase.replace(tzinfo=timezone.utc)
        except Exception:
            purchase = now - timedelta(days=1)
    else:
        purchase = now - timedelta(days=1)
    shelf_life = (expiry - purchase).total_seconds()
    if shelf_life <= 0:
        return "expired"
    elapsed = (now - purchase).total_seconds()
    pct = (elapsed / shelf_life) * 100
    if pct >= 90:
        return "expired"
    if pct >= 75:
        return "expiring_soon"
    return "active"


# ═══════════════════════════════════════════
# AUTH ROUTES
# ═══════════════════════════════════════════

@api_router.post("/auth/register")
async def register(req: RegisterRequest):
    existing = await db.users.find_one({"email": req.email}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    now = datetime.now(timezone.utc).isoformat()
    user = {
        "user_id": user_id,
        "name": req.name,
        "email": req.email,
        "password_hash": hash_password(req.password),
        "phone": None,
        "dietary_preference": "veg",
        "language": "en",
        "household_id": None,
        "onboarding_complete": False,
        "picture": None,
        "location_city": None,
        "location_country": None,
        "created_at": now,
        "updated_at": now,
    }
    await db.users.insert_one(user)
    token = create_jwt(user_id)
    return {"user": clean_user(user), "token": token}


@api_router.post("/auth/login")
async def login(req: LoginRequest):
    user = await db.users.find_one({"email": req.email}, {"_id": 0})
    if not user or not user.get("password_hash"):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    if not verify_password(req.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = create_jwt(user["user_id"])
    return {"user": clean_user(user), "token": token}


@api_router.get("/auth/session")
async def google_auth_session(request: Request):
    session_id = request.headers.get("X-Session-ID") or request.query_params.get("session_id")
    if not session_id:
        raise HTTPException(status_code=400, detail="Missing session_id")
    async with httpx.AsyncClient() as http:
        resp = await http.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": session_id}
        )
    if resp.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid session")
    data = resp.json()
    email = data.get("email")
    name = data.get("name", "")
    picture = data.get("picture", "")
    session_token = data.get("session_token", str(uuid.uuid4()))
    now = datetime.now(timezone.utc).isoformat()
    existing = await db.users.find_one({"email": email}, {"_id": 0})
    if existing:
        user_id = existing["user_id"]
        await db.users.update_one({"user_id": user_id}, {"$set": {"name": name, "picture": picture, "updated_at": now}})
    else:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        user = {
            "user_id": user_id, "name": name, "email": email, "picture": picture,
            "phone": None, "dietary_preference": "veg", "language": "en",
            "household_id": None, "onboarding_complete": False,
            "location_city": None, "location_country": None,
            "created_at": now, "updated_at": now,
        }
        await db.users.insert_one(user)
    await db.user_sessions.delete_many({"user_id": user_id})
    await db.user_sessions.insert_one({
        "user_id": user_id, "session_token": session_token,
        "expires_at": datetime.now(timezone.utc) + timedelta(days=7),
        "created_at": datetime.now(timezone.utc),
    })
    user_doc = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    response = JSONResponse({"user": clean_user(user_doc), "token": session_token})
    response.set_cookie("session_token", session_token, httponly=True, secure=True, samesite="none", path="/", max_age=7*24*3600)
    return response


@api_router.get("/auth/me")
async def get_me(request: Request):
    user = await get_current_user(request)
    return clean_user(user)


@api_router.post("/auth/logout")
async def logout(request: Request):
    token = request.cookies.get("session_token")
    auth_header = request.headers.get("Authorization")
    if auth_header and auth_header.startswith("Bearer "):
        t = auth_header.split(" ")[1]
        await db.user_sessions.delete_one({"session_token": t})
    if token:
        await db.user_sessions.delete_one({"session_token": token})
    response = JSONResponse({"message": "Logged out"})
    response.delete_cookie("session_token", path="/")
    return response


# ═══════════════════════════════════════════
# ONBOARDING
# ═══════════════════════════════════════════

@api_router.post("/onboarding")
async def complete_onboarding(req: OnboardingRequest, request: Request):
    user = await get_current_user(request)
    now = datetime.now(timezone.utc).isoformat()
    update_data = {
        "dietary_preference": req.dietary_preference,
        "location_city": req.location_city,
        "location_country": req.location_country,
        "onboarding_complete": True,
        "updated_at": now,
    }
    await db.users.update_one({"user_id": user["user_id"]}, {"$set": update_data})

    # Create household if user doesn't have one
    if not user.get("household_id"):
        household_id = f"hh_{uuid.uuid4().hex[:10]}"
        invite_code = uuid.uuid4().hex[:8].upper()
        hh_name = req.household_name or f"{user['name']}'s Home"
        household = {
            "household_id": household_id,
            "name": hh_name,
            "invite_code": invite_code,
            "location_city": req.location_city,
            "location_country": req.location_country,
            "location_lat": None,
            "location_lng": None,
            "adults_count": req.adults_count,
            "children_count": req.children_count,
            "children_ages": req.children_ages,
            "veggie_storage": req.veggie_storage,
            "shopping_list_behavior": "essential_only",
            "notification_time": "09:00",
            "members": [user["user_id"]],
            "created_at": now,
            "updated_at": now,
        }
        await db.households.insert_one(household)
        await db.users.update_one({"user_id": user["user_id"]}, {"$set": {"household_id": household_id}})

    updated = await db.users.find_one({"user_id": user["user_id"]}, {"_id": 0})
    return clean_user(updated)


# ═══════════════════════════════════════════
# HOUSEHOLD
# ═══════════════════════════════════════════

@api_router.get("/household")
async def get_household(request: Request):
    user = await get_current_user(request)
    if not user.get("household_id"):
        raise HTTPException(status_code=404, detail="No household")
    hh = await db.households.find_one({"household_id": user["household_id"]}, {"_id": 0})
    if not hh:
        raise HTTPException(status_code=404, detail="Household not found")
    members = []
    for mid in hh.get("members", []):
        m = await db.users.find_one({"user_id": mid}, {"_id": 0, "password_hash": 0})
        if m:
            members.append({"user_id": m["user_id"], "name": m.get("name", ""), "email": m.get("email", ""), "picture": m.get("picture")})
    hh["member_details"] = members
    return hh


@api_router.post("/household")
async def create_household(req: HouseholdCreate, request: Request):
    user = await get_current_user(request)
    now = datetime.now(timezone.utc).isoformat()
    household_id = f"hh_{uuid.uuid4().hex[:10]}"
    invite_code = uuid.uuid4().hex[:8].upper()
    household = {
        "household_id": household_id, "name": req.name, "invite_code": invite_code,
        "location_city": None, "location_country": None, "location_lat": None, "location_lng": None,
        "adults_count": 1, "children_count": 0, "children_ages": [],
        "veggie_storage": "fridge", "shopping_list_behavior": "essential_only",
        "notification_time": "09:00", "members": [user["user_id"]],
        "created_at": now, "updated_at": now,
    }
    await db.households.insert_one(household)
    await db.users.update_one({"user_id": user["user_id"]}, {"$set": {"household_id": household_id, "updated_at": now}})
    return {"household_id": household_id, "invite_code": invite_code, "name": req.name}


@api_router.post("/household/join")
async def join_household(req: HouseholdJoin, request: Request):
    user = await get_current_user(request)
    hh = await db.households.find_one({"invite_code": req.invite_code.strip().upper()}, {"_id": 0})
    if not hh:
        raise HTTPException(status_code=404, detail="Invalid invite code")
    now = datetime.now(timezone.utc).isoformat()
    if user["user_id"] not in hh.get("members", []):
        await db.households.update_one({"household_id": hh["household_id"]}, {"$push": {"members": user["user_id"]}, "$set": {"updated_at": now}})
    await db.users.update_one({"user_id": user["user_id"]}, {"$set": {"household_id": hh["household_id"], "updated_at": now}})
    return {"household_id": hh["household_id"], "name": hh.get("name", ""), "invite_code": hh["invite_code"]}


@api_router.put("/household")
async def update_household(request: Request):
    user = await get_current_user(request)
    if not user.get("household_id"):
        raise HTTPException(status_code=404, detail="No household")
    body = await request.json()
    allowed = ["name", "adults_count", "children_count", "children_ages", "veggie_storage",
               "shopping_list_behavior", "notification_time", "location_city", "location_country"]
    now = datetime.now(timezone.utc).isoformat()
    update = {k: v for k, v in body.items() if k in allowed}
    update["updated_at"] = now
    await db.households.update_one({"household_id": user["household_id"]}, {"$set": update})
    hh = await db.households.find_one({"household_id": user["household_id"]}, {"_id": 0})
    return hh


# ═══════════════════════════════════════════
# PANTRY ITEMS — Full CRUD with lifecycle
# ═══════════════════════════════════════════

@api_router.get("/pantry")
async def get_pantry(request: Request, category: Optional[str] = None, status: Optional[str] = None, search: Optional[str] = None):
    user = await get_current_user(request)
    if not user.get("household_id"):
        return []
    query: dict = {"household_id": user["household_id"]}
    if category:
        query["category"] = category
    if search:
        query["name"] = {"$regex": re.escape(search), "$options": "i"}
    items = await db.pantry_items.find(query, {"_id": 0}).to_list(500)
    # Recompute live statuses for non-terminal items
    for item in items:
        if item.get("status") not in ("finished", "discarded"):
            item["status"] = compute_status(item.get("purchase_date"), item.get("expiry_date"))
    if status:
        items = [i for i in items if i.get("status") == status]
    # Sort: expired → expiring_soon → active → finished → discarded
    order = {"expired": 0, "expiring_soon": 1, "active": 2, "finished": 3, "discarded": 4}
    items.sort(key=lambda x: (order.get(x.get("status", "active"), 5), x.get("expiry_date") or "9999"))
    return items


@api_router.post("/pantry")
async def add_pantry_item(req: PantryItemCreate, request: Request):
    user = await get_current_user(request)
    if not user.get("household_id"):
        raise HTTPException(status_code=400, detail="Complete onboarding first to create a household")
    now = datetime.now(timezone.utc).isoformat()
    item_id = f"item_{uuid.uuid4().hex[:12]}"
    purchase_date = req.purchase_date or now
    # If no shelf_life_days provided, use default for category
    shelf_life = req.shelf_life_days
    if not shelf_life and not req.expiry_date:
        shelf_life = DEFAULT_SHELF_LIFE.get(req.category or "Other", 30)
    # If no expiry date, compute from shelf life
    expiry_date = req.expiry_date
    if not expiry_date and shelf_life:
        expiry_dt = datetime.now(timezone.utc) + timedelta(days=shelf_life)
        expiry_date = expiry_dt.strftime("%Y-%m-%d")
    status_val = compute_status(purchase_date, expiry_date)
    # Determine veg based on user preference
    is_veg = user.get("dietary_preference", "veg") == "veg"
    # Upsert into master grocery database
    master_id = await upsert_master_item(
        req.name, req.category or "Other", req.unit or "pieces",
        shelf_life, is_veg, req.storage_location or "pantry"
    )
    item = {
        "item_id": item_id,
        "household_id": user["household_id"],
        "name": req.name.strip(),
        "quantity": req.quantity or 1,
        "unit": req.unit or "pieces",
        "category": req.category or "Other",
        "storage_location": req.storage_location or "pantry",
        "purchase_date": purchase_date,
        "expiry_date": expiry_date,
        "shelf_life_days": shelf_life,
        "status": status_val,
        "is_essential": req.is_essential,
        "notes": req.notes,
        "cost": req.cost,
        "master_item_id": master_id,
        "added_by": user["user_id"],
        "added_by_name": user.get("name", ""),
        "finished_by": None,
        "finished_by_name": None,
        "created_at": now,
        "updated_at": now,
    }
    await db.pantry_items.insert_one(item)
    await log_activity(user, "added", req.name, item_id, {"quantity": req.quantity, "unit": req.unit, "category": req.category})
    item.pop("_id", None)
    return item


@api_router.put("/pantry/{item_id}")
async def update_pantry_item(item_id: str, req: PantryItemUpdate, request: Request):
    user = await get_current_user(request)
    item = await db.pantry_items.find_one({"item_id": item_id, "household_id": user.get("household_id")}, {"_id": 0})
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    now = datetime.now(timezone.utc).isoformat()
    update_data = {k: v for k, v in req.dict(exclude_none=True).items()}
    update_data["updated_at"] = now
    if req.status == "finished":
        update_data["finished_by"] = user["user_id"]
        update_data["finished_by_name"] = user.get("name", "")
    await db.pantry_items.update_one({"item_id": item_id}, {"$set": update_data})
    action = req.status if req.status in ("finished", "discarded") else "edited"
    await log_activity(user, action, item["name"], item_id, update_data)
    updated = await db.pantry_items.find_one({"item_id": item_id}, {"_id": 0})
    return updated


@api_router.delete("/pantry/{item_id}")
async def delete_pantry_item(item_id: str, request: Request):
    user = await get_current_user(request)
    item = await db.pantry_items.find_one({"item_id": item_id, "household_id": user.get("household_id")}, {"_id": 0})
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    await db.pantry_items.delete_one({"item_id": item_id})
    await log_activity(user, "deleted", item["name"], item_id, {})
    return {"message": "Deleted"}


@api_router.post("/pantry/{item_id}/finish")
async def finish_item(item_id: str, request: Request):
    user = await get_current_user(request)
    item = await db.pantry_items.find_one({"item_id": item_id, "household_id": user.get("household_id")}, {"_id": 0})
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    now = datetime.now(timezone.utc).isoformat()
    await db.pantry_items.update_one({"item_id": item_id}, {"$set": {
        "status": "finished", "finished_by": user["user_id"],
        "finished_by_name": user.get("name", ""), "updated_at": now,
    }})
    await log_activity(user, "finished", item["name"], item_id, {})
    # Auto-add to shopping list if essential (per PRD 5.3)
    if item.get("is_essential"):
        await auto_add_to_shopping(user, item)
    updated = await db.pantry_items.find_one({"item_id": item_id}, {"_id": 0})
    return {"item": updated, "is_essential": item.get("is_essential", False)}


@api_router.post("/pantry/{item_id}/discard")
async def discard_item(item_id: str, request: Request):
    user = await get_current_user(request)
    item = await db.pantry_items.find_one({"item_id": item_id, "household_id": user.get("household_id")}, {"_id": 0})
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    now = datetime.now(timezone.utc).isoformat()
    await db.pantry_items.update_one({"item_id": item_id}, {"$set": {"status": "discarded", "updated_at": now}})
    await log_activity(user, "discarded", item["name"], item_id, {})
    return {"message": "Item discarded"}


@api_router.get("/pantry/check-duplicate")
async def check_duplicate(request: Request, name: str):
    user = await get_current_user(request)
    if not user.get("household_id"):
        return {"exists": False}
    existing = await db.pantry_items.find_one({
        "household_id": user["household_id"],
        "name": {"$regex": f"^{re.escape(name.strip())}$", "$options": "i"},
        "status": {"$in": ["active", "expiring_soon"]}
    }, {"_id": 0})
    return {"exists": bool(existing), "item": existing}


@api_router.post("/pantry/{item_id}/add-to-shopping")
async def add_to_shopping_from_pantry(item_id: str, request: Request):
    user = await get_current_user(request)
    item = await db.pantry_items.find_one({"item_id": item_id}, {"_id": 0})
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    await auto_add_to_shopping(user, item)
    return {"message": "Added to shopping list"}


# ═══════════════════════════════════════════
# SHOPPING LIST
# ═══════════════════════════════════════════

async def auto_add_to_shopping(user: dict, item: dict):
    now = datetime.now(timezone.utc).isoformat()
    shop_id = f"shop_{uuid.uuid4().hex[:12]}"
    shop_item = {
        "shop_id": shop_id,
        "household_id": user["household_id"],
        "name": item["name"],
        "quantity": item.get("quantity", 1),
        "unit": item.get("unit", "pieces"),
        "category": item.get("category", "Other"),
        "is_checked": False,
        "added_by": user["user_id"],
        "added_by_name": user.get("name", ""),
        "source": "auto_essential",
        "master_item_id": item.get("master_item_id"),
        "created_at": now,
        "updated_at": now,
    }
    await db.shopping_list.insert_one(shop_item)
    await log_activity(user, "shopping_list_add", item["name"], shop_id, {"source": "auto_essential"})


@api_router.get("/shopping")
async def get_shopping_list(request: Request):
    user = await get_current_user(request)
    if not user.get("household_id"):
        return []
    items = await db.shopping_list.find({"household_id": user["household_id"]}, {"_id": 0}).to_list(500)
    items.sort(key=lambda x: (x.get("is_checked", False), x.get("created_at", "")))
    return items


@api_router.post("/shopping")
async def add_shopping_item(req: ShoppingItemCreate, request: Request):
    user = await get_current_user(request)
    if not user.get("household_id"):
        raise HTTPException(status_code=400, detail="Complete onboarding first")
    now = datetime.now(timezone.utc).isoformat()
    shop_id = f"shop_{uuid.uuid4().hex[:12]}"
    item = {
        "shop_id": shop_id,
        "household_id": user["household_id"],
        "name": req.name.strip(),
        "quantity": req.quantity or 1,
        "unit": req.unit or "pieces",
        "category": req.category or "Other",
        "is_checked": False,
        "added_by": user["user_id"],
        "added_by_name": user.get("name", ""),
        "source": "manual",
        "master_item_id": None,
        "created_at": now,
        "updated_at": now,
    }
    await db.shopping_list.insert_one(item)
    await log_activity(user, "shopping_list_add", req.name, shop_id, {"quantity": req.quantity})
    item.pop("_id", None)
    return item


@api_router.put("/shopping/{shop_id}")
async def update_shopping_item(shop_id: str, req: ShoppingItemUpdate, request: Request):
    user = await get_current_user(request)
    update_data = req.dict(exclude_none=True)
    if not update_data:
        raise HTTPException(status_code=400, detail="Nothing to update")
    update_data["updated_at"] = datetime.now(timezone.utc).isoformat()
    await db.shopping_list.update_one({"shop_id": shop_id}, {"$set": update_data})
    if req.is_checked is True:
        item = await db.shopping_list.find_one({"shop_id": shop_id}, {"_id": 0})
        if item:
            await log_activity(user, "shopping_list_check", item.get("name", ""), shop_id, {})
    updated = await db.shopping_list.find_one({"shop_id": shop_id}, {"_id": 0})
    return updated


@api_router.delete("/shopping/{shop_id}")
async def delete_shopping_item(shop_id: str, request: Request):
    user = await get_current_user(request)
    await db.shopping_list.delete_one({"shop_id": shop_id})
    return {"message": "Deleted"}


# ═══════════════════════════════════════════
# ACTIVITY LOGS
# ═══════════════════════════════════════════

async def log_activity(user: dict, action: str, item_name: str, item_id: str, metadata: dict):
    log = {
        "log_id": f"log_{uuid.uuid4().hex[:12]}",
        "household_id": user.get("household_id"),
        "user_id": user["user_id"],
        "user_name": user.get("name", ""),
        "action": action,
        "item_name": item_name,
        "item_id": item_id,
        "metadata": metadata,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.activity_logs.insert_one(log)


@api_router.get("/logs")
async def get_logs(request: Request, limit: int = 50, skip: int = 0):
    user = await get_current_user(request)
    if not user.get("household_id"):
        return []
    logs = await db.activity_logs.find(
        {"household_id": user["household_id"]}, {"_id": 0}
    ).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    return logs


# ═══════════════════════════════════════════
# DASHBOARD
# ═══════════════════════════════════════════

@api_router.get("/dashboard")
async def get_dashboard(request: Request):
    user = await get_current_user(request)
    hh_id = user.get("household_id")
    if not hh_id:
        return {"total_items": 0, "expiring_soon": 0, "expired": 0, "shopping_count": 0, "recent_activity": []}
    all_items = await db.pantry_items.find(
        {"household_id": hh_id, "status": {"$nin": ["finished", "discarded"]}}, {"_id": 0}
    ).to_list(500)
    expired_count = 0
    expiring_count = 0
    for item in all_items:
        s = compute_status(item.get("purchase_date"), item.get("expiry_date"))
        if s == "expired":
            expired_count += 1
        elif s == "expiring_soon":
            expiring_count += 1
    shopping_count = await db.shopping_list.count_documents({"household_id": hh_id, "is_checked": False})
    recent = await db.activity_logs.find(
        {"household_id": hh_id}, {"_id": 0}
    ).sort("created_at", -1).limit(10).to_list(10)
    return {
        "total_items": len(all_items),
        "expiring_soon": expiring_count,
        "expired": expired_count,
        "shopping_count": shopping_count,
        "recent_activity": recent,
    }


# ═══════════════════════════════════════════
# USER SETTINGS
# ═══════════════════════════════════════════

@api_router.put("/user/settings")
async def update_settings(request: Request):
    user = await get_current_user(request)
    body = await request.json()
    allowed = ["name", "dietary_preference", "language", "location_city", "location_country", "phone"]
    now = datetime.now(timezone.utc).isoformat()
    update = {k: v for k, v in body.items() if k in allowed}
    update["updated_at"] = now
    await db.users.update_one({"user_id": user["user_id"]}, {"$set": update})
    updated = await db.users.find_one({"user_id": user["user_id"]}, {"_id": 0})
    return clean_user(updated)


# ═══════════════════════════════════════════
# AI: IMAGE ANALYSIS (GPT-4o Vision)
# ═══════════════════════════════════════════

@api_router.post("/ai/analyze-image")
async def analyze_image(request: Request):
    user = await get_current_user(request)
    body = await request.json()
    image_base64 = body.get("image")
    if not image_base64:
        raise HTTPException(status_code=400, detail="No image provided")
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent
        api_key = os.environ.get("EMERGENT_LLM_KEY")
        chat = LlmChat(
            api_key=api_key,
            session_id=f"img_{uuid.uuid4().hex[:8]}",
            system_message="""You are a grocery item analyzer for Indian/South Asian households. Analyze the image and extract grocery item information.
Return ONLY a valid JSON object with these fields:
- name: item name (use common Indian/South Asian names if applicable, e.g., "Masoor Dal", "Paneer", "Atta")
- quantity: estimated quantity (number)
- unit: unit of measurement (g, kg, L, ml, pieces, dozen)
- category: one of [Grains & Pulses, Dairy, Fruits, Vegetables, Spices & Condiments, Oils & Ghee, Snacks & Packaged Food, Beverages, Meat & Seafood, Eggs, Frozen Items, Cooked Food, Other]
- expiry_date: expiry date if visible on packaging (ISO format YYYY-MM-DD), null if not visible
- brand: brand name if visible, null otherwise
- storage_suggestion: one of [fridge, pantry, freezer]
- shelf_life_days: estimated shelf life in days if no expiry date visible
- is_veg: boolean, true if vegetarian item

ONLY return valid JSON, no markdown, no explanation."""
        ).with_model("openai", "gpt-4o")
        image_content = ImageContent(image_base64=image_base64)
        msg = UserMessage(text="Analyze this grocery item image and extract all information.", file_contents=[image_content])
        response = await chat.send_message(msg)
        resp_text = response.strip()
        if resp_text.startswith("```"):
            resp_text = resp_text.split("\n", 1)[1] if "\n" in resp_text else resp_text[3:]
            resp_text = resp_text.rsplit("```", 1)[0]
        result = json.loads(resp_text)
        return result
    except json.JSONDecodeError:
        return {"name": "Unknown Item", "quantity": 1, "unit": "pieces", "category": "Other", "raw_response": str(response)[:200]}
    except Exception as e:
        logger.error(f"Image analysis error: {e}")
        raise HTTPException(status_code=500, detail=f"Image analysis failed: {str(e)}")


# ═══════════════════════════════════════════
# AI: VOICE TRANSCRIPTION (Whisper)
# ═══════════════════════════════════════════

@api_router.post("/ai/transcribe")
async def transcribe_audio(request: Request, file: UploadFile = File(...)):
    try:
        # Verify user is authenticated
        await get_current_user(request)
        from emergentintegrations.llm.openai import OpenAISpeechToText
        api_key = os.environ.get("EMERGENT_LLM_KEY")
        stt = OpenAISpeechToText(api_key=api_key)
        with tempfile.NamedTemporaryFile(suffix=".m4a", delete=False) as tmp:
            content = await file.read()
            tmp.write(content)
            tmp_path = tmp.name
        with open(tmp_path, "rb") as audio_file:
            response = await stt.transcribe(
                file=audio_file, model="whisper-1", response_format="json",
                prompt="This may contain Hindi, Hinglish, English grocery items. Examples: masoor dal, atta, paneer, tomato, dhaniya, haldi, jeera, aloo, pyaz, doodh."
            )
        os.unlink(tmp_path)
        text = response.text if hasattr(response, 'text') else str(response)
        parsed = await parse_voice_input(text)
        return {"transcription": text, "parsed": parsed}
    except Exception as e:
        logger.error(f"Transcription error: {e}")
        raise HTTPException(status_code=500, detail=f"Transcription failed: {str(e)}")


async def parse_voice_input(text: str) -> dict:
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage
        api_key = os.environ.get("EMERGENT_LLM_KEY")
        chat = LlmChat(
            api_key=api_key,
            session_id=f"parse_{uuid.uuid4().hex[:8]}",
            system_message="""You parse grocery voice commands in Hindi/Hinglish/English into structured data.
Return ONLY valid JSON with: name, quantity (number), unit, category, action (add/finish/discard), expiry_date (YYYY-MM-DD or null).
Categories: Grains & Pulses, Dairy, Fruits, Vegetables, Spices & Condiments, Oils & Ghee, Snacks & Packaged Food, Beverages, Meat & Seafood, Eggs, Frozen Items, Cooked Food, Other.
Examples:
"Masoor dal add kar do 1 kg" → {"name":"Masoor Dal","quantity":1,"unit":"kg","category":"Grains & Pulses","action":"add","expiry_date":null}
"Tomato khatam ho gaya" → {"name":"Tomato","quantity":0,"unit":"pieces","category":"Vegetables","action":"finish","expiry_date":null}
"500g paneer add karo, 5 April tak" → {"name":"Paneer","quantity":500,"unit":"g","category":"Dairy","action":"add","expiry_date":"2026-04-05"}
ONLY return valid JSON."""
        ).with_model("openai", "gpt-4o")
        msg = UserMessage(text=f"Parse this grocery voice input: \"{text}\"")
        response = await chat.send_message(msg)
        resp_text = response.strip()
        if resp_text.startswith("```"):
            resp_text = resp_text.split("\n", 1)[1] if "\n" in resp_text else resp_text[3:]
            resp_text = resp_text.rsplit("```", 1)[0]
        return json.loads(resp_text)
    except Exception:
        return {"name": text, "quantity": 1, "unit": "pieces", "category": "Other", "action": "add", "expiry_date": None}


# ═══════════════════════════════════════════
# CATEGORIES
# ═══════════════════════════════════════════

@api_router.get("/categories")
async def get_categories():
    return CATEGORIES


# ═══════════════════════════════════════════
# HEALTH CHECK
# ═══════════════════════════════════════════

@api_router.get("/health")
async def health():
    return {"status": "ok", "timestamp": datetime.now(timezone.utc).isoformat()}


# ═══════════════════════════════════════════
# APP SETUP
# ═══════════════════════════════════════════

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
