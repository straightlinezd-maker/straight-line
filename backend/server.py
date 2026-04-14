from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

from fastapi import FastAPI, APIRouter, HTTPException, Request, Depends, UploadFile, File, Form
from fastapi.responses import StreamingResponse
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from bson import ObjectId
import os
import logging
import bcrypt
import jwt
import uuid
import io
import base64
import tempfile
from datetime import datetime, timezone, timedelta
from pydantic import BaseModel, Field
from typing import List, Optional
from fpdf import FPDF
from PIL import Image

# Config
mongo_url = os.environ['MONGO_URL']
db_name = os.environ['DB_NAME']
jwt_secret = os.environ['JWT_SECRET']
admin_email = os.environ.get('ADMIN_EMAIL', 'admin@straightline.hr')
admin_password = os.environ.get('ADMIN_PASSWORD', 'StraightLine2024!')

JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE = 60 * 24  # 24 hours for mobile
REFRESH_TOKEN_EXPIRE = 30  # 30 days

client = AsyncIOMotorClient(mongo_url)
db = client[db_name]

app = FastAPI()
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ============ MODELS ============

class UserRegister(BaseModel):
    email: str
    password: str
    first_name: str
    last_name: str
    phone: str = ""
    address: str = ""
    city: str = ""
    country: str = ""
    company: str = ""

class UserLogin(BaseModel):
    email: str
    password: str

class BoatCreate(BaseModel):
    model: str
    manufacturer: str
    year: Optional[int] = None
    length_m: Optional[float] = None
    width_m: Optional[float] = None
    draft_m: Optional[float] = None
    displacement_kg: Optional[float] = None
    fuel_type: str = ""
    engine_type: str = ""
    engine_manufacturer: str = ""
    engine_ps: Optional[int] = None
    engine_hours: Optional[int] = None
    condition: str = "used_good"
    options: List[str] = []
    inventory: List[str] = []
    last_service_date: str = ""
    last_service_details: str = ""
    description: str = ""
    price: Optional[float] = None
    location: str = ""
    video_url: str = ""
    cabins: Optional[int] = None
    berths: Optional[int] = None
    max_speed_knots: Optional[float] = None
    cruise_speed_knots: Optional[float] = None
    fuel_capacity_l: Optional[float] = None
    water_capacity_l: Optional[float] = None
    hull_material: str = ""
    boat_type: str = ""

class ReservationCreate(BaseModel):
    boat_id: str
    message: str = ""
    preferred_date: str = ""

class ReservationStatusUpdate(BaseModel):
    status: str

class UserRoleUpdate(BaseModel):
    role: str

class UserStatusUpdate(BaseModel):
    status: str

# ============ AUTH HELPERS ============

def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")

def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))

def create_access_token(user_id: str, email: str, role: str) -> str:
    payload = {
        "sub": user_id, "email": email, "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE),
        "type": "access"
    }
    return jwt.encode(payload, jwt_secret, algorithm=JWT_ALGORITHM)

def create_refresh_token(user_id: str) -> str:
    payload = {
        "sub": user_id,
        "exp": datetime.now(timezone.utc) + timedelta(days=REFRESH_TOKEN_EXPIRE),
        "type": "refresh"
    }
    return jwt.encode(payload, jwt_secret, algorithm=JWT_ALGORITHM)

async def get_current_user(request: Request) -> dict:
    auth_header = request.headers.get("Authorization", "")
    token = None
    if auth_header.startswith("Bearer "):
        token = auth_header[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, jwt_secret, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        user["id"] = str(user["_id"])
        del user["_id"]
        user.pop("password_hash", None)
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

def require_roles(*roles):
    async def checker(request: Request):
        user = await get_current_user(request)
        if user.get("role") not in roles:
            raise HTTPException(status_code=403, detail="Insufficient permissions")
        return user
    return checker

def serialize_user(user: dict) -> dict:
    result = {**user}
    if "_id" in result:
        result["id"] = str(result["_id"])
        del result["_id"]
    result.pop("password_hash", None)
    if "created_at" in result and isinstance(result["created_at"], datetime):
        result["created_at"] = result["created_at"].isoformat()
    return result

def serialize_doc(doc: dict) -> dict:
    result = {**doc}
    if "_id" in result:
        result["id"] = str(result["_id"])
        del result["_id"]
    for key, val in result.items():
        if isinstance(val, datetime):
            result[key] = val.isoformat()
        if isinstance(val, ObjectId):
            result[key] = str(val)
    return result

# ============ AUTH ROUTES ============

@api_router.post("/auth/register")
async def register(data: UserRegister):
    email = data.email.strip().lower()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user_doc = {
        "email": email,
        "password_hash": hash_password(data.password),
        "first_name": data.first_name,
        "last_name": data.last_name,
        "phone": data.phone,
        "address": data.address,
        "city": data.city,
        "country": data.country,
        "company": data.company,
        "role": "client",
        "status": "pending",
        "created_at": datetime.now(timezone.utc)
    }
    result = await db.users.insert_one(user_doc)
    user_id = str(result.inserted_id)
    return {
        "message": "Registration successful. Please wait for admin approval.",
        "user": {
            "id": user_id,
            "email": email,
            "first_name": data.first_name,
            "last_name": data.last_name,
            "role": "client",
            "status": "pending"
        }
    }

@api_router.post("/auth/login")
async def login(data: UserLogin):
    email = data.email.strip().lower()
    user = await db.users.find_one({"email": email})
    if not user:
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if not verify_password(data.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if user.get("status") == "pending":
        raise HTTPException(status_code=403, detail="Your account is pending approval. Please wait for admin to approve your access.")
    if user.get("status") == "rejected":
        raise HTTPException(status_code=403, detail="Your account has been rejected. Please contact support.")
    user_id = str(user["_id"])
    access_token = create_access_token(user_id, email, user["role"])
    refresh_token = create_refresh_token(user_id)
    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "user": serialize_user(user)
    }

@api_router.get("/auth/me")
async def get_me(user: dict = Depends(get_current_user)):
    return {"user": user}

@api_router.post("/auth/refresh")
async def refresh_token(request: Request):
    body = await request.json()
    token = body.get("refresh_token")
    if not token:
        raise HTTPException(status_code=401, detail="No refresh token")
    try:
        payload = jwt.decode(token, jwt_secret, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        user_id = str(user["_id"])
        new_access = create_access_token(user_id, user["email"], user["role"])
        return {"access_token": new_access, "user": serialize_user(user)}
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Refresh token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid refresh token")

# ============ USER MANAGEMENT ============

@api_router.get("/users")
async def list_users(user: dict = Depends(require_roles("super_admin"))):
    users = await db.users.find({}, {"password_hash": 0}).to_list(1000)
    return {"users": [serialize_doc(u) for u in users]}

@api_router.put("/users/{user_id}/status")
async def update_user_status(user_id: str, data: UserStatusUpdate, user: dict = Depends(require_roles("super_admin"))):
    if data.status not in ["approved", "pending", "rejected"]:
        raise HTTPException(status_code=400, detail="Invalid status")
    result = await db.users.update_one({"_id": ObjectId(user_id)}, {"$set": {"status": data.status}})
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    return {"message": f"User status updated to {data.status}"}

@api_router.put("/users/{user_id}/role")
async def update_user_role(user_id: str, data: UserRoleUpdate, user: dict = Depends(require_roles("super_admin"))):
    if data.role not in ["client", "collaborator", "super_admin"]:
        raise HTTPException(status_code=400, detail="Invalid role")
    result = await db.users.update_one({"_id": ObjectId(user_id)}, {"$set": {"role": data.role}})
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    return {"message": f"User role updated to {data.role}"}

@api_router.delete("/users/{user_id}")
async def delete_user(user_id: str, user: dict = Depends(require_roles("super_admin"))):
    result = await db.users.delete_one({"_id": ObjectId(user_id)})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    return {"message": "User deleted"}

# ============ BOAT ROUTES ============

@api_router.post("/boats")
async def create_boat(data: BoatCreate, user: dict = Depends(require_roles("super_admin", "collaborator"))):
    boat_doc = data.dict()
    boat_doc["created_by"] = user["id"]
    boat_doc["created_by_name"] = f"{user.get('first_name', '')} {user.get('last_name', '')}".strip()
    boat_doc["photo_count"] = 0
    boat_doc["created_at"] = datetime.now(timezone.utc)
    boat_doc["updated_at"] = datetime.now(timezone.utc)
    result = await db.boats.insert_one(boat_doc)
    boat_doc["id"] = str(result.inserted_id)
    del boat_doc["_id"]
    return {"boat": serialize_doc(boat_doc)}

@api_router.get("/boats")
async def list_boats(user: dict = Depends(get_current_user)):
    if user.get("role") == "client" and user.get("status") != "approved":
        raise HTTPException(status_code=403, detail="Account not yet approved")
    boats = await db.boats.find({}, {"_id": 1, "model": 1, "manufacturer": 1, "year": 1,
        "price": 1, "condition": 1, "location": 1, "boat_type": 1, "engine_type": 1,
        "engine_ps": 1, "length_m": 1, "photo_count": 1, "created_at": 1}).to_list(1000)
    result = []
    for b in boats:
        boat = serialize_doc(b)
        cover = await db.boat_photos.find_one({"boat_id": boat["id"], "is_cover": True}, {"_id": 0, "data": 1})
        if not cover:
            cover = await db.boat_photos.find_one({"boat_id": boat["id"]}, {"_id": 0, "data": 1})
        boat["cover_photo"] = cover["data"] if cover else None
        result.append(boat)
    return {"boats": result}

@api_router.get("/boats/{boat_id}")
async def get_boat(boat_id: str, user: dict = Depends(get_current_user)):
    if user.get("role") == "client" and user.get("status") != "approved":
        raise HTTPException(status_code=403, detail="Account not yet approved")
    boat = await db.boats.find_one({"_id": ObjectId(boat_id)})
    if not boat:
        raise HTTPException(status_code=404, detail="Boat not found")
    boat_data = serialize_doc(boat)
    photos = await db.boat_photos.find({"boat_id": boat_id}).to_list(20)
    boat_data["photos"] = [{"id": str(p["_id"]), "data": p["data"], "is_cover": p.get("is_cover", False), "order": p.get("order", 0)} for p in photos]
    return {"boat": boat_data}

@api_router.put("/boats/{boat_id}")
async def update_boat(boat_id: str, data: BoatCreate, user: dict = Depends(require_roles("super_admin", "collaborator"))):
    update_data = data.dict()
    update_data["updated_at"] = datetime.now(timezone.utc)
    result = await db.boats.update_one({"_id": ObjectId(boat_id)}, {"$set": update_data})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Boat not found")
    boat = await db.boats.find_one({"_id": ObjectId(boat_id)})
    return {"boat": serialize_doc(boat)}

@api_router.delete("/boats/{boat_id}")
async def delete_boat(boat_id: str, user: dict = Depends(require_roles("super_admin"))):
    result = await db.boats.delete_one({"_id": ObjectId(boat_id)})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Boat not found")
    await db.boat_photos.delete_many({"boat_id": boat_id})
    return {"message": "Boat deleted"}

# ============ BOAT PHOTOS ============

@api_router.post("/boats/{boat_id}/photos")
async def upload_photos(boat_id: str, request: Request, user: dict = Depends(require_roles("super_admin", "collaborator"))):
    boat = await db.boats.find_one({"_id": ObjectId(boat_id)})
    if not boat:
        raise HTTPException(status_code=404, detail="Boat not found")
    body = await request.json()
    photos_data = body.get("photos", [])
    if not photos_data:
        raise HTTPException(status_code=400, detail="No photos provided")
    current_count = await db.boat_photos.count_documents({"boat_id": boat_id})
    if current_count + len(photos_data) > 15:
        raise HTTPException(status_code=400, detail=f"Maximum 15 photos. Currently {current_count}, trying to add {len(photos_data)}")
    inserted = []
    for i, photo_b64 in enumerate(photos_data):
        photo_doc = {
            "boat_id": boat_id,
            "data": photo_b64,
            "is_cover": current_count == 0 and i == 0,
            "order": current_count + i,
            "created_at": datetime.now(timezone.utc)
        }
        result = await db.boat_photos.insert_one(photo_doc)
        inserted.append({"id": str(result.inserted_id), "order": photo_doc["order"], "is_cover": photo_doc["is_cover"]})
    new_count = await db.boat_photos.count_documents({"boat_id": boat_id})
    await db.boats.update_one({"_id": ObjectId(boat_id)}, {"$set": {"photo_count": new_count}})
    return {"message": f"{len(inserted)} photos uploaded", "photos": inserted}

@api_router.delete("/boats/{boat_id}/photos/{photo_id}")
async def delete_photo(boat_id: str, photo_id: str, user: dict = Depends(require_roles("super_admin", "collaborator"))):
    result = await db.boat_photos.delete_one({"_id": ObjectId(photo_id), "boat_id": boat_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Photo not found")
    new_count = await db.boat_photos.count_documents({"boat_id": boat_id})
    await db.boats.update_one({"_id": ObjectId(boat_id)}, {"$set": {"photo_count": new_count}})
    return {"message": "Photo deleted"}

@api_router.put("/boats/{boat_id}/photos/{photo_id}/cover")
async def set_cover_photo(boat_id: str, photo_id: str, user: dict = Depends(require_roles("super_admin", "collaborator"))):
    await db.boat_photos.update_many({"boat_id": boat_id}, {"$set": {"is_cover": False}})
    result = await db.boat_photos.update_one({"_id": ObjectId(photo_id), "boat_id": boat_id}, {"$set": {"is_cover": True}})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Photo not found")
    return {"message": "Cover photo set"}

# ============ RESERVATIONS ============

@api_router.post("/reservations")
async def create_reservation(data: ReservationCreate, user: dict = Depends(get_current_user)):
    if user.get("role") == "client" and user.get("status") != "approved":
        raise HTTPException(status_code=403, detail="Account not yet approved")
    boat = await db.boats.find_one({"_id": ObjectId(data.boat_id)})
    if not boat:
        raise HTTPException(status_code=404, detail="Boat not found")
    res_doc = {
        "boat_id": data.boat_id,
        "boat_model": boat.get("model", ""),
        "boat_manufacturer": boat.get("manufacturer", ""),
        "user_id": user["id"],
        "user_name": f"{user.get('first_name', '')} {user.get('last_name', '')}".strip(),
        "user_email": user.get("email", ""),
        "user_phone": user.get("phone", ""),
        "message": data.message,
        "preferred_date": data.preferred_date,
        "status": "pending",
        "created_at": datetime.now(timezone.utc)
    }
    result = await db.reservations.insert_one(res_doc)
    res_doc["id"] = str(result.inserted_id)
    del res_doc["_id"]
    return {"reservation": serialize_doc(res_doc)}

@api_router.get("/reservations")
async def list_reservations(user: dict = Depends(require_roles("super_admin"))):
    reservations = await db.reservations.find().sort("created_at", -1).to_list(1000)
    return {"reservations": [serialize_doc(r) for r in reservations]}

@api_router.get("/reservations/my")
async def my_reservations(user: dict = Depends(get_current_user)):
    reservations = await db.reservations.find({"user_id": user["id"]}).sort("created_at", -1).to_list(100)
    return {"reservations": [serialize_doc(r) for r in reservations]}

@api_router.put("/reservations/{res_id}/status")
async def update_reservation_status(res_id: str, data: ReservationStatusUpdate, user: dict = Depends(require_roles("super_admin"))):
    if data.status not in ["pending", "accepted", "rejected", "completed"]:
        raise HTTPException(status_code=400, detail="Invalid status")
    result = await db.reservations.update_one({"_id": ObjectId(res_id)}, {"$set": {"status": data.status}})
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Reservation not found")
    return {"message": f"Reservation status updated to {data.status}"}

# ============ PDF GENERATION ============

class BoatPDF(FPDF):
    def header(self):
        self.set_fill_color(5, 5, 5)
        self.rect(0, 0, 210, 40, 'F')
        self.set_text_color(212, 175, 55)
        self.set_font('Helvetica', 'B', 22)
        self.set_y(8)
        self.cell(0, 10, 'STRAIGHT LINE', 0, 1, 'C')
        self.set_font('Helvetica', '', 10)
        self.cell(0, 6, 'Posredovanje pri kupnji plovila', 0, 1, 'C')
        self.set_y(45)

    def footer(self):
        self.set_y(-25)
        self.set_draw_color(212, 175, 55)
        self.line(10, self.get_y(), 200, self.get_y())
        self.set_font('Helvetica', '', 8)
        self.set_text_color(100, 100, 100)
        self.ln(3)
        self.cell(0, 4, 'STRAIGHT LINE d.o.o. | Ul. Ante Starcevica 10, 232333 Privlaka', 0, 1, 'C')
        self.cell(0, 4, 'Tel: +385 0991904797 | Email: straightline.zd@gmail.com', 0, 1, 'C')
        self.cell(0, 4, f'Page {self.page_no()}/{{nb}}', 0, 0, 'C')

@api_router.get("/boats/{boat_id}/pdf")
async def generate_boat_pdf(boat_id: str, user: dict = Depends(get_current_user)):
    boat = await db.boats.find_one({"_id": ObjectId(boat_id)})
    if not boat:
        raise HTTPException(status_code=404, detail="Boat not found")
    boat_data = serialize_doc(boat)
    photos = await db.boat_photos.find({"boat_id": boat_id}).to_list(20)

    pdf = BoatPDF()
    pdf.alias_nb_pages()
    pdf.set_auto_page_break(auto=True, margin=30)
    pdf.add_page()

    # Title
    pdf.set_text_color(0, 0, 0)
    pdf.set_font('Helvetica', 'B', 18)
    title = f"{boat_data.get('manufacturer', '')} {boat_data.get('model', '')}"
    pdf.cell(0, 10, title, 0, 1, 'C')
    pdf.ln(5)

    # Gold line
    pdf.set_draw_color(212, 175, 55)
    pdf.set_line_width(0.5)
    pdf.line(10, pdf.get_y(), 200, pdf.get_y())
    pdf.ln(8)

    # Specs section
    def add_spec(label, value):
        if value and str(value).strip():
            pdf.set_font('Helvetica', 'B', 10)
            pdf.set_text_color(80, 80, 80)
            pdf.cell(60, 7, label, 0, 0)
            pdf.set_font('Helvetica', '', 10)
            pdf.set_text_color(0, 0, 0)
            pdf.cell(0, 7, str(value), 0, 1)

    pdf.set_font('Helvetica', 'B', 14)
    pdf.set_text_color(212, 175, 55)
    pdf.cell(0, 10, 'TECHNICAL SPECIFICATIONS', 0, 1)
    pdf.ln(2)

    condition_map = {"new": "New", "used_very_good": "Used - Very Good", "used_good": "Used - Good", "used_bad": "Used - Bad Condition"}
    add_spec("Manufacturer:", boat_data.get("manufacturer", ""))
    add_spec("Model:", boat_data.get("model", ""))
    add_spec("Year:", boat_data.get("year", ""))
    add_spec("Boat Type:", boat_data.get("boat_type", ""))
    add_spec("Condition:", condition_map.get(boat_data.get("condition", ""), boat_data.get("condition", "")))
    add_spec("Length:", f"{boat_data.get('length_m', '')} m" if boat_data.get("length_m") else "")
    add_spec("Width:", f"{boat_data.get('width_m', '')} m" if boat_data.get("width_m") else "")
    add_spec("Draft:", f"{boat_data.get('draft_m', '')} m" if boat_data.get("draft_m") else "")
    add_spec("Displacement:", f"{boat_data.get('displacement_kg', '')} kg" if boat_data.get("displacement_kg") else "")
    add_spec("Hull Material:", boat_data.get("hull_material", ""))
    add_spec("Cabins:", boat_data.get("cabins", ""))
    add_spec("Berths:", boat_data.get("berths", ""))
    pdf.ln(5)

    # Engine section
    pdf.set_font('Helvetica', 'B', 14)
    pdf.set_text_color(212, 175, 55)
    pdf.cell(0, 10, 'ENGINE DETAILS', 0, 1)
    pdf.ln(2)
    add_spec("Engine Type:", boat_data.get("engine_type", ""))
    add_spec("Engine Manufacturer:", boat_data.get("engine_manufacturer", ""))
    add_spec("Engine Power:", f"{boat_data.get('engine_ps', '')} PS" if boat_data.get("engine_ps") else "")
    add_spec("Engine Hours:", boat_data.get("engine_hours", ""))
    add_spec("Fuel Type:", boat_data.get("fuel_type", ""))
    add_spec("Max Speed:", f"{boat_data.get('max_speed_knots', '')} knots" if boat_data.get("max_speed_knots") else "")
    add_spec("Cruise Speed:", f"{boat_data.get('cruise_speed_knots', '')} knots" if boat_data.get("cruise_speed_knots") else "")
    add_spec("Fuel Capacity:", f"{boat_data.get('fuel_capacity_l', '')} L" if boat_data.get("fuel_capacity_l") else "")
    add_spec("Water Capacity:", f"{boat_data.get('water_capacity_l', '')} L" if boat_data.get("water_capacity_l") else "")
    pdf.ln(5)

    # Price
    if boat_data.get("price"):
        pdf.set_font('Helvetica', 'B', 14)
        pdf.set_text_color(212, 175, 55)
        pdf.cell(0, 10, 'PRICE', 0, 1)
        pdf.set_font('Helvetica', 'B', 16)
        pdf.set_text_color(0, 0, 0)
        pdf.cell(0, 10, f"EUR {boat_data['price']:,.2f}", 0, 1)
        pdf.ln(3)

    # Service
    if boat_data.get("last_service_date") or boat_data.get("last_service_details"):
        pdf.set_font('Helvetica', 'B', 14)
        pdf.set_text_color(212, 175, 55)
        pdf.cell(0, 10, 'LAST SERVICE', 0, 1)
        pdf.ln(2)
        add_spec("Date:", boat_data.get("last_service_date", ""))
        if boat_data.get("last_service_details"):
            pdf.set_font('Helvetica', '', 10)
            pdf.set_text_color(0, 0, 0)
            pdf.multi_cell(0, 6, boat_data["last_service_details"])
        pdf.ln(3)

    # Options
    if boat_data.get("options"):
        pdf.set_font('Helvetica', 'B', 14)
        pdf.set_text_color(212, 175, 55)
        pdf.cell(0, 10, 'OPTIONS & EQUIPMENT', 0, 1)
        pdf.set_font('Helvetica', '', 10)
        pdf.set_text_color(0, 0, 0)
        for opt in boat_data["options"]:
            pdf.cell(5, 6, '', 0, 0)
            pdf.cell(0, 6, f"- {opt}", 0, 1)
        pdf.ln(3)

    # Inventory
    if boat_data.get("inventory"):
        pdf.set_font('Helvetica', 'B', 14)
        pdf.set_text_color(212, 175, 55)
        pdf.cell(0, 10, 'INVENTORY', 0, 1)
        pdf.set_font('Helvetica', '', 10)
        pdf.set_text_color(0, 0, 0)
        for item in boat_data["inventory"]:
            pdf.cell(5, 6, '', 0, 0)
            pdf.cell(0, 6, f"- {item}", 0, 1)
        pdf.ln(3)

    # Description
    if boat_data.get("description"):
        pdf.set_font('Helvetica', 'B', 14)
        pdf.set_text_color(212, 175, 55)
        pdf.cell(0, 10, 'DESCRIPTION', 0, 1)
        pdf.set_font('Helvetica', '', 10)
        pdf.set_text_color(0, 0, 0)
        pdf.multi_cell(0, 6, boat_data["description"])
        pdf.ln(3)

    # Photos
    if photos:
        pdf.add_page()
        pdf.set_font('Helvetica', 'B', 14)
        pdf.set_text_color(212, 175, 55)
        pdf.cell(0, 10, 'PHOTOS', 0, 1)
        pdf.ln(5)
        for photo in photos:
            try:
                b64 = photo["data"]
                if "," in b64:
                    b64 = b64.split(",")[1]
                img_bytes = base64.b64decode(b64)
                img = Image.open(io.BytesIO(img_bytes))
                with tempfile.NamedTemporaryFile(suffix=".jpg", delete=False) as tmp:
                    img.save(tmp, format="JPEG", quality=85)
                    tmp_path = tmp.name
                img_w, img_h = img.size
                max_w = 180
                ratio = max_w / img_w
                display_h = min(img_h * ratio, 120)
                if pdf.get_y() + display_h > 260:
                    pdf.add_page()
                pdf.image(tmp_path, x=15, w=max_w, h=display_h)
                pdf.ln(5)
                os.unlink(tmp_path)
            except Exception as e:
                logger.error(f"Error adding photo to PDF: {e}")
                continue

    # Terms
    pdf.add_page()
    pdf.set_font('Helvetica', 'B', 14)
    pdf.set_text_color(212, 175, 55)
    pdf.cell(0, 10, 'TERMS & CONDITIONS', 0, 1)
    pdf.set_font('Helvetica', '', 9)
    pdf.set_text_color(80, 80, 80)
    terms = [
        "1. All prices are indicative and subject to change without notice.",
        "2. Photos are for illustration purposes. Actual boat may vary.",
        "3. A full inspection is recommended before purchase.",
        "4. STRAIGHT LINE d.o.o. acts as broker and is not the owner of the vessels.",
        "5. All technical specifications are provided by the seller and should be independently verified.",
        "6. This document does not constitute a binding offer or contract.",
        "7. For more information, please contact us at straightline.zd@gmail.com or +385 0991904797."
    ]
    for t in terms:
        pdf.multi_cell(0, 5, t)
        pdf.ln(1)

    pdf_bytes = pdf.output()
    filename = f"STRAIGHT_LINE_{boat_data.get('manufacturer', '')}_{boat_data.get('model', '')}".replace(" ", "_")
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}.pdf"'}
    )

# ============ STATS ============

@api_router.get("/stats")
async def get_stats(user: dict = Depends(require_roles("super_admin"))):
    total_boats = await db.boats.count_documents({})
    total_users = await db.users.count_documents({})
    pending_users = await db.users.count_documents({"status": "pending"})
    total_reservations = await db.reservations.count_documents({})
    pending_reservations = await db.reservations.count_documents({"status": "pending"})
    return {
        "total_boats": total_boats,
        "total_users": total_users,
        "pending_users": pending_users,
        "total_reservations": total_reservations,
        "pending_reservations": pending_reservations
    }

# ============ HEALTH ============

@api_router.get("/health")
async def health():
    return {"status": "ok", "service": "STRAIGHT LINE Boat Platform"}

# ============ STARTUP ============

@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    # Seed admin
    existing = await db.users.find_one({"email": admin_email})
    if existing is None:
        hashed = hash_password(admin_password)
        await db.users.insert_one({
            "email": admin_email,
            "password_hash": hashed,
            "first_name": "Admin",
            "last_name": "Straight Line",
            "phone": "+385 0991904797",
            "address": "Ul. Ante Starcevica 10",
            "city": "Privlaka",
            "country": "Croatia",
            "company": "STRAIGHT LINE d.o.o.",
            "role": "super_admin",
            "status": "approved",
            "created_at": datetime.now(timezone.utc)
        })
        logger.info(f"Admin user seeded: {admin_email}")
    elif not verify_password(admin_password, existing["password_hash"]):
        await db.users.update_one({"email": admin_email}, {"$set": {"password_hash": hash_password(admin_password)}})
        logger.info("Admin password updated")
    logger.info("STRAIGHT LINE Boat Platform started")

@app.on_event("shutdown")
async def shutdown():
    client.close()

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
