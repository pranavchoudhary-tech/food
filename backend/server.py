from fastapi import FastAPI, APIRouter, HTTPException, Header, Response, Request
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import httpx
from emergentintegrations.llm.chat import LlmChat, UserMessage
from passlib.context import CryptContext
from jose import JWTError, jwt

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# Security Configuration
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
SECRET_KEY = os.environ.get('JWT_SECRET_KEY', 'your-secret-key-change-in-production-' + str(uuid.uuid4()))
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7  # 7 days

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")

# Models
class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: str
    name: str
    picture: Optional[str] = None
    role: Optional[str] = None  # donor, receiver, driver
    address: Optional[str] = None
    lat: Optional[float] = None
    lng: Optional[float] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserSession(BaseModel):
    model_config = ConfigDict(extra="ignore")
    user_id: str
    session_token: str
    expires_at: datetime
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class FoodListing(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    donor_id: str
    donor_name: Optional[str] = None
    title: str
    description: str
    quantity: str
    food_type: str
    photos: Optional[List[str]] = []
    address: str
    lat: float
    lng: float
    spoilage_window: Optional[str] = None
    expiry_time: Optional[datetime] = None
    status: str = "available"  # available, assigned, completed
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class FoodRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    listing_id: str
    receiver_id: str
    receiver_name: Optional[str] = None
    receiver_address: Optional[str] = None
    receiver_lat: Optional[float] = None
    receiver_lng: Optional[float] = None
    status: str = "pending"  # pending, assigned, in_transit, delivered
    assigned_driver_id: Optional[str] = None
    driver_name: Optional[str] = None
    requested_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Delivery(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    request_id: str
    driver_id: str
    status: str = "assigned"  # assigned, in_transit, delivered
    pickup_time: Optional[datetime] = None
    delivery_time: Optional[datetime] = None
    distance: Optional[float] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# Input Models
class SessionDataRequest(BaseModel):
    session_id: str

class ProfileUpdate(BaseModel):
    role: Optional[str] = None
    address: Optional[str] = None
    lat: Optional[float] = None
    lng: Optional[float] = None

class ListingCreate(BaseModel):
    title: str
    description: str
    quantity: str
    food_type: str
    photos: Optional[List[str]] = []
    address: str
    lat: float
    lng: float

class PredictRequest(BaseModel):
    description: str
    quantity: Optional[str] = None
    food_type: str

class RequestCreate(BaseModel):
    listing_id: str

class AssignDriverRequest(BaseModel):
    driver_id: str

class StatusUpdate(BaseModel):
    status: str

# Authentication Models
class SignupRequest(BaseModel):
    email: str
    password: str
    name: str

class LoginRequest(BaseModel):
    email: str
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str
    user: User

# Helper Functions - Authentication
def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_user_from_token(token: str) -> Optional[User]:
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            return None
        
        user_doc = await db.users.find_one({"id": user_id})
        if not user_doc:
            return None
        
        return User(**user_doc)
    except JWTError:
        return None

# Helper Functions
async def get_current_user(request: Request) -> Optional[User]:
    # Try to get token from cookie or Authorization header
    token = request.cookies.get("session_token")
    if not token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            token = auth_header.split(" ")[1]
    
    if not token:
        return None
    
    # First try JWT token authentication
    user = await get_user_from_token(token)
    if user:
        return user
    
    # Fallback to session-based authentication (OAuth)
    session = await db.user_sessions.find_one({"session_token": token})
    if not session:
        return None
    
    # Handle both string and datetime formats for expires_at
    expires_at = session["expires_at"]
    if isinstance(expires_at, str):
        # Parse ISO format string and ensure UTC timezone
        expires_at = datetime.fromisoformat(expires_at.replace('Z', '+00:00'))
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
    elif isinstance(expires_at, datetime):
        # Ensure datetime has timezone
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
    
    # Get current time with UTC timezone
    current_time = datetime.now(timezone.utc)
    
    # Check if session has expired
    if expires_at < current_time:
        return None
    
    user_doc = await db.users.find_one({"id": session["user_id"]})
    if not user_doc:
        return None
    
    return User(**user_doc)

# Auth Routes - Custom Email/Password Authentication
@api_router.post("/auth/signup", response_model=Token)
async def signup(signup_data: SignupRequest, response: Response):
    """Create a new user account with email and password"""
    # Check if user already exists
    existing_user = await db.users.find_one({"email": signup_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Validate password strength (minimum 6 characters)
    if len(signup_data.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")
    
    # Create new user
    user = User(
        email=signup_data.email,
        name=signup_data.name,
        picture=None,
        role=None
    )
    
    # Hash password and store credentials
    password_hash = get_password_hash(signup_data.password)
    
    # Store user
    user_dict = user.model_dump()
    user_dict["created_at"] = user_dict["created_at"].isoformat()
    user_dict["password_hash"] = password_hash
    await db.users.insert_one(user_dict)
    
    # Create access token
    access_token = create_access_token(data={"sub": user.id})
    
    # Set cookie
    response.set_cookie(
        key="session_token",
        value=access_token,
        httponly=False,
        secure=True,
        samesite="lax",
        path="/",
        max_age=ACCESS_TOKEN_EXPIRE_MINUTES * 60
    )
    
    return Token(access_token=access_token, token_type="bearer", user=user)

@api_router.post("/auth/login", response_model=Token)
async def login(login_data: LoginRequest, response: Response):
    """Login with email and password"""
    # Find user
    user_doc = await db.users.find_one({"email": login_data.email})
    if not user_doc:
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    # Verify password
    if "password_hash" not in user_doc:
        raise HTTPException(status_code=401, detail="Account created with OAuth. Please use Google login.")
    
    if not verify_password(login_data.password, user_doc["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    # Create user object (exclude password_hash)
    user_doc.pop("password_hash", None)
    user = User(**user_doc)
    
    # Create access token
    access_token = create_access_token(data={"sub": user.id})
    
    # Set cookie
    response.set_cookie(
        key="session_token",
        value=access_token,
        httponly=False,
        secure=True,
        samesite="lax",
        path="/",
        max_age=ACCESS_TOKEN_EXPIRE_MINUTES * 60
    )
    
    return Token(access_token=access_token, token_type="bearer", user=user)

# Auth Routes - OAuth (Emergent)
@api_router.post("/auth/session")
async def process_session(response: Response, x_session_id: str = Header(None)):
    if not x_session_id:
        raise HTTPException(status_code=400, detail="X-Session-ID header required")
    
    try:
        async with httpx.AsyncClient() as client:
            resp = await client.get(
                "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
                headers={"X-Session-ID": x_session_id}
            )
            resp.raise_for_status()
            session_data = resp.json()
        
        existing_user = await db.users.find_one({"email": session_data["email"]})
        
        if not existing_user:
            user = User(
                id=session_data["id"],
                email=session_data["email"],
                name=session_data["name"],
                picture=session_data.get("picture")
            )
            user_dict = user.model_dump()
            user_dict["created_at"] = user_dict["created_at"].isoformat()
            await db.users.insert_one(user_dict)
        else:
            user = User(**existing_user)
        
        session_token = session_data["session_token"]
        expires_at = datetime.now(timezone.utc) + timedelta(days=7)
        
        user_session = UserSession(
            user_id=user.id,
            session_token=session_token,
            expires_at=expires_at
        )
        session_dict = user_session.model_dump()
        session_dict["expires_at"] = session_dict["expires_at"].isoformat()
        session_dict["created_at"] = session_dict["created_at"].isoformat()
        await db.user_sessions.insert_one(session_dict)
        
        response.set_cookie(
            key="session_token",
            value=session_token,
            httponly=False,  # Allow JavaScript access for debugging
            secure=True,
            samesite="lax",  # Changed from "none" to "lax" for better compatibility
            path="/",
            max_age=7*24*60*60
        )
        
        return {"user": user.model_dump(), "session_token": session_token}
    except Exception as e:
        logging.error(f"Session processing error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/auth/me")
async def get_me(request: Request):
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user

@api_router.post("/auth/logout")
async def logout(request: Request, response: Response):
    user = await get_current_user(request)
    if user:
        session_token = request.cookies.get("session_token")
        if session_token:
            await db.user_sessions.delete_one({"session_token": session_token})
    
    response.delete_cookie(key="session_token", path="/")
    return {"message": "Logged out successfully"}

@api_router.put("/auth/profile")
async def update_profile(profile: ProfileUpdate, request: Request):
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    update_data = profile.model_dump(exclude_none=True)
    if update_data:
        await db.users.update_one({"id": user.id}, {"$set": update_data})
    
    updated_user = await db.users.find_one({"id": user.id})
    return User(**updated_user)

# Food Listing Routes
@api_router.post("/listings", response_model=FoodListing)
async def create_listing(listing_data: ListingCreate, request: Request):
    user = await get_current_user(request)
    if not user or user.role != "donor":
        raise HTTPException(status_code=403, detail="Only donors can create listings")
    
    listing = FoodListing(
        **listing_data.model_dump(),
        donor_id=user.id,
        donor_name=user.name
    )
    
    listing_dict = listing.model_dump()
    listing_dict["created_at"] = listing_dict["created_at"].isoformat()
    if listing_dict.get("expiry_time"):
        listing_dict["expiry_time"] = listing_dict["expiry_time"].isoformat()
    
    await db.food_listings.insert_one(listing_dict)
    return listing

@api_router.get("/listings", response_model=List[FoodListing])
async def get_listings(status: Optional[str] = None):
    query = {}
    if status:
        query["status"] = status
    else:
        query["status"] = "available"
    
    listings = await db.food_listings.find(query, {"_id": 0}).sort("created_at", -1).to_list(100)
    
    for listing in listings:
        if isinstance(listing.get("created_at"), str):
            listing["created_at"] = datetime.fromisoformat(listing["created_at"])
        if listing.get("expiry_time") and isinstance(listing["expiry_time"], str):
            listing["expiry_time"] = datetime.fromisoformat(listing["expiry_time"])
    
    return listings

@api_router.get("/listings/my")
async def get_my_listings(request: Request):
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    listings = await db.food_listings.find({"donor_id": user.id}, {"_id": 0}).sort("created_at", -1).to_list(100)
    
    for listing in listings:
        if isinstance(listing.get("created_at"), str):
            listing["created_at"] = datetime.fromisoformat(listing["created_at"])
        if listing.get("expiry_time") and isinstance(listing["expiry_time"], str):
            listing["expiry_time"] = datetime.fromisoformat(listing["expiry_time"])
    
    return listings

@api_router.post("/listings/predict")
async def predict_food_details(data: PredictRequest):
    try:
        llm_key = os.environ.get('EMERGENT_LLM_KEY')
        if not llm_key:
            raise HTTPException(status_code=500, detail="LLM key not configured")
        
        chat = LlmChat(
            api_key=llm_key,
            session_id=f"predict-{uuid.uuid4()}",
            system_message="You are a food wastage prediction AI. Provide concise, practical predictions."
        ).with_model("openai", "gpt-4o-mini")
        
        prompt = f"""Analyze this food donation:
Food Type: {data.food_type}
Description: {data.description}
Quantity: {data.quantity or 'Not specified'}

Provide:
1. Estimated spoilage window (e.g., '2 hours', '6 hours', '1 day')
2. Recommended serving size or portion estimate
3. Brief storage/handling tip

Format: Just 3 short bullet points, no extra text."""
        
        message = UserMessage(text=prompt)
        response = await chat.send_message(message)
        
        return {"prediction": response}
    except Exception as e:
        logging.error(f"Prediction error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# Request Routes
@api_router.post("/requests", response_model=FoodRequest)
async def create_request(req_data: RequestCreate, request: Request):
    user = await get_current_user(request)
    if not user or user.role != "receiver":
        raise HTTPException(status_code=403, detail="Only receivers can request food")
    
    listing = await db.food_listings.find_one({"id": req_data.listing_id})
    if not listing or listing["status"] != "available":
        raise HTTPException(status_code=404, detail="Listing not available")
    
    food_request = FoodRequest(
        listing_id=req_data.listing_id,
        receiver_id=user.id,
        receiver_name=user.name,
        receiver_address=user.address,
        receiver_lat=user.lat,
        receiver_lng=user.lng
    )
    
    request_dict = food_request.model_dump()
    request_dict["requested_at"] = request_dict["requested_at"].isoformat()
    await db.requests.insert_one(request_dict)
    
    await db.food_listings.update_one(
        {"id": req_data.listing_id},
        {"$set": {"status": "assigned"}}
    )
    
    return food_request

@api_router.get("/requests")
async def get_requests(request: Request):
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    if user.role == "receiver":
        requests = await db.requests.find({"receiver_id": user.id}, {"_id": 0}).sort("requested_at", -1).to_list(100)
    elif user.role == "donor":
        my_listings = await db.food_listings.find({"donor_id": user.id}, {"_id": 0}).to_list(1000)
        listing_ids = [listing["id"] for listing in my_listings]
        requests = await db.requests.find({"listing_id": {"$in": listing_ids}}, {"_id": 0}).sort("requested_at", -1).to_list(100)
    else:
        requests = []
    
    for req in requests:
        if isinstance(req.get("requested_at"), str):
            req["requested_at"] = datetime.fromisoformat(req["requested_at"])
    
    return requests

@api_router.put("/requests/{request_id}/assign-driver")
async def assign_driver(request_id: str, data: AssignDriverRequest, request: Request):
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    food_request = await db.requests.find_one({"id": request_id})
    if not food_request:
        raise HTTPException(status_code=404, detail="Request not found")
    
    driver = await db.users.find_one({"id": data.driver_id, "role": "driver"})
    if not driver:
        raise HTTPException(status_code=404, detail="Driver not found")
    
    await db.requests.update_one(
        {"id": request_id},
        {"$set": {"assigned_driver_id": data.driver_id, "driver_name": driver["name"], "status": "assigned"}}
    )
    
    delivery = Delivery(
        request_id=request_id,
        driver_id=data.driver_id
    )
    delivery_dict = delivery.model_dump()
    delivery_dict["created_at"] = delivery_dict["created_at"].isoformat()
    await db.deliveries.insert_one(delivery_dict)
    
    updated = await db.requests.find_one({"id": request_id}, {"_id": 0})
    return updated

@api_router.put("/requests/{request_id}/status")
async def update_request_status(request_id: str, data: StatusUpdate, request: Request):
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    await db.requests.update_one(
        {"id": request_id},
        {"$set": {"status": data.status}}
    )
    
    updated = await db.requests.find_one({"id": request_id}, {"_id": 0})
    return updated

# Delivery Routes
@api_router.get("/deliveries")
async def get_deliveries(request: Request):
    user = await get_current_user(request)
    if not user or user.role != "driver":
        raise HTTPException(status_code=403, detail="Only drivers can view deliveries")
    
    deliveries = await db.deliveries.find({"driver_id": user.id}, {"_id": 0}).sort("created_at", -1).to_list(100)
    
    for delivery in deliveries:
        if isinstance(delivery.get("created_at"), str):
            delivery["created_at"] = datetime.fromisoformat(delivery["created_at"])
        if delivery.get("pickup_time") and isinstance(delivery["pickup_time"], str):
            delivery["pickup_time"] = datetime.fromisoformat(delivery["pickup_time"])
        if delivery.get("delivery_time") and isinstance(delivery["delivery_time"], str):
            delivery["delivery_time"] = datetime.fromisoformat(delivery["delivery_time"])
    
    return deliveries

@api_router.put("/deliveries/{delivery_id}/status")
async def update_delivery_status(delivery_id: str, data: StatusUpdate, request: Request):
    user = await get_current_user(request)
    if not user or user.role != "driver":
        raise HTTPException(status_code=403, detail="Only drivers can update deliveries")
    
    update_data = {"status": data.status}
    
    if data.status == "in_transit":
        update_data["pickup_time"] = datetime.now(timezone.utc).isoformat()
    elif data.status == "delivered":
        update_data["delivery_time"] = datetime.now(timezone.utc).isoformat()
    
    await db.deliveries.update_one(
        {"id": delivery_id},
        {"$set": update_data}
    )
    
    delivery = await db.deliveries.find_one({"id": delivery_id})
    if delivery:
        await db.requests.update_one(
            {"id": delivery["request_id"]},
            {"$set": {"status": data.status}}
        )
    
    updated = await db.deliveries.find_one({"id": delivery_id}, {"_id": 0})
    return updated

# Impact Stats
@api_router.get("/impact/stats")
async def get_impact_stats():
    total_listings = await db.food_listings.count_documents({})
    completed = await db.food_listings.count_documents({"status": "completed"})
    total_requests = await db.requests.count_documents({})
    delivered = await db.requests.count_documents({"status": "delivered"})
    
    return {
        "total_donations": total_listings,
        "completed_donations": completed,
        "total_requests": total_requests,
        "meals_delivered": delivered,
        "meals_saved": delivered
    }

@api_router.get("/impact/user/{user_id}")
async def get_user_impact(user_id: str):
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    if user.get("role") == "donor":
        total_donations = await db.food_listings.count_documents({"donor_id": user_id})
        completed = await db.food_listings.count_documents({"donor_id": user_id, "status": "completed"})
        return {"total_donations": total_donations, "completed_donations": completed}
    elif user.get("role") == "receiver":
        total_received = await db.requests.count_documents({"receiver_id": user_id})
        delivered = await db.requests.count_documents({"receiver_id": user_id, "status": "delivered"})
        return {"total_received": total_received, "delivered": delivered}
    elif user.get("role") == "driver":
        total_deliveries = await db.deliveries.count_documents({"driver_id": user_id})
        completed = await db.deliveries.count_documents({"driver_id": user_id, "status": "delivered"})
        return {"total_deliveries": total_deliveries, "completed_deliveries": completed}
    
    return {}

# Available drivers for assignment
@api_router.get("/drivers")
async def get_available_drivers():
    drivers = await db.users.find({"role": "driver"}, {"_id": 0, "id": 1, "name": 1, "email": 1}).to_list(100)
    return drivers

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()