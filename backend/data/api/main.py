from dotenv import load_dotenv; load_dotenv()
FOOD_FACTS = {
    "lime": "Lime is a citrus fruit rich in vitamin C. Used in drinks, salads, and as a flavor enhancer. Supports immunity, aids digestion, and adds a refreshing taste. Store in a cool, dry place and refrigerate after cutting.",
    "apple": "Apple is a fiber-rich fruit with antioxidants. Good for digestion, heart health, and hydration. Eaten raw, in salads, or as juice. Store in a cool place.",
    "banana": "Banana is high in potassium and quick energy. Supports muscle function and gut health. Eaten raw or in smoothies. Store at room temperature.",
    "tomato": "Tomato is rich in vitamin C, potassium, and lycopene. Good for heart and skin health. Used in salads, sauces, and cooking. Store at room temperature, refrigerate after cutting.",
    "strawberry": "Strawberry is high in vitamin C, fiber, and antioxidants. Supports immunity and skin health. Eaten raw or in desserts. Refrigerate for freshness.",
    "carrot": "Carrot is rich in beta-carotene (vitamin A), good for vision and immunity. Eaten raw, cooked, or juiced. Store in the refrigerator.",
    "cucumber": "Cucumber is hydrating and low-calorie. Good for skin and digestion. Eaten raw in salads. Store in the refrigerator.",
    "beef": "Beef is a protein-rich meat, source of iron and B vitamins. Supports muscle health. Cook thoroughly before eating. Refrigerate or freeze.",
    "fish": "Fish is high in protein and omega-3 fatty acids. Good for heart and brain health. Cook before eating. Refrigerate or freeze.",
    "bread": "Bread is a carbohydrate source, provides energy. Whole grain bread adds fiber. Store in a cool, dry place.",
    "bell pepper": "Bell pepper is rich in vitamin C and antioxidants. Good for immunity and skin. Eaten raw or cooked. Store in the refrigerator.",
    "bitter gourd": "Bitter gourd is low-calorie, supports blood sugar control. Used in cooking. Store in the refrigerator.",
    "dairy": "Dairy products (milk, cheese, yogurt) are rich in calcium and protein. Good for bones and teeth. Refrigerate always.",
    "meat": "Meat is a protein source, provides iron and B vitamins. Cook thoroughly. Refrigerate or freeze.",
    "fruit": "Fruits are rich in vitamins, minerals, and fiber. Support overall health. Eat a variety for best benefits.",
    "vegetable": "Vegetables provide vitamins, minerals, and fiber. Support digestion and immunity. Eat a variety daily."
}
import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from fastapi import FastAPI, File, UploadFile, Form, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import shutil
import os
import json
from pathlib import Path
from urllib import request as urlrequest
from urllib.error import URLError, HTTPError
from collections import Counter
from typing import Literal
from pydantic import BaseModel
from fastapi.responses import StreamingResponse
import csv
from io import StringIO
try:
    from backend.services.predict import handle_prediction
    from backend.database.config import get_db
    from backend.database.models import ScanHistory, User
except ModuleNotFoundError:
    # Fallback when running from inside the backend directory.
    from services.predict import handle_prediction
    from database.config import get_db
    from database.models import ScanHistory, User
from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3001",
        "http://localhost:3002",
        "http://127.0.0.1:3002",
        "http://localhost:3003",
        "http://127.0.0.1:3003",
        "http://localhost:3004",
        "http://127.0.0.1:3004"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_FOLDER = "backend/uploads"
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
HEATMAP_FOLDER = "backend/data/heatmaps"
os.makedirs(HEATMAP_FOLDER, exist_ok=True)

app.mount("/heatmaps", StaticFiles(directory=HEATMAP_FOLDER), name="heatmaps")
app.mount("/uploads", StaticFiles(directory=UPLOAD_FOLDER), name="uploads")


def _safe_json_list(value: str | None) -> list:
    if not value:
        return []
    try:
        parsed = json.loads(value)
        return parsed if isinstance(parsed, list) else []
    except json.JSONDecodeError:
        return []


def _ensure_user_exists(db: Session, user_id: int) -> None:
    existing_user = db.query(User).filter(User.id == user_id).first()
    if existing_user:
        return

    fallback_user = User(
        id=user_id,
        username=f"user_{user_id}",
        email=f"user_{user_id}@local.dev",
    )
    db.add(fallback_user)
    try:
        db.commit()
    except SQLAlchemyError:
        db.rollback()
        raise

@app.get("/")
def home():
    return {
        "message": "Food Analyzer API Running",
        "api_file": __file__,
        "has_assistant_route": any(route.path == "/assistant" for route in app.routes),
    }


class AssistantRequest(BaseModel):
    question: str
    context: dict | None = None


KNOWN_FOODS = [
    "apple", "banana", "tomato", "strawberry", "fish", "meat", "beef", "bread", "carrot",
    "cucumber", "dairy", "lime", "bell pepper", "pepper", "bitter gourd", "fruit", "vegetable",
]


def _detect_food_from_question(question: str, fallback_food: str) -> str:
    q = question.lower()
    for food in KNOWN_FOODS:
        if food in q:
            return food
    return fallback_food


def _assistant_via_external_api(question: str, context: dict) -> str | None:
    print("[DEBUG] _assistant_via_external_api called with question:", question)
    # Try Ollama first
    ollama_url = os.getenv("LLM_API_BASE_URL", "").strip()
    ollama_model = os.getenv("LLM_MODEL", "llama3").strip()
    ollama_api_key = os.getenv("LLM_API_KEY", "").strip()

    if ollama_url:
        # Use Ollama API
        import time
        system_prompt = (
            "You are an expert food safety assistant. Answer user questions about food spoilage, allergy risks, storage tips, and healthy diet suggestions in a clear, concise, and practical manner. Keep answers short (1-3 lines) and easy to understand."
        )
        user_prompt = (
            f"Question: {question}\n"
            f"Latest context JSON: {json.dumps(context, ensure_ascii=True)}\n"
            f"Request timestamp: {time.time()}\n"
            "Answer briefly in 1-3 lines."
        )
        payload = {
            "model": ollama_model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "stream": False
        }
        body = json.dumps(payload).encode("utf-8")
        req = urlrequest.Request(
            ollama_url.rstrip("/") + "/v1/chat/completions",
            data=body,
            headers={
                "Content-Type": "application/json",
            },
        )
        print("[Ollama API] Payload sent:", json.dumps(payload, indent=2))
        try:
            with urlrequest.urlopen(req, timeout=60) as resp:
                raw = resp.read().decode("utf-8")
                print("[Ollama API] Raw response:", raw)
                data = json.loads(raw)
                choices = data.get("choices") or []
                if choices:
                    msg = choices[0].get("message") or {}
                    answer = str(msg.get("content") or "").strip()
                    print("[DEBUG] Ollama answer:", answer)
                    if not answer:
                        return None
                    return answer
        except Exception as e:
            print("[Ollama API] Error:", repr(e))
            return None
        return None

    # Fallback: Groq or other OpenAI-compatible API
    api_key = os.getenv("ASSISTANT_API_KEY", "").strip()
    api_url = os.getenv("ASSISTANT_API_URL", "").strip()
    api_model = os.getenv("ASSISTANT_API_MODEL", "llama-3.1-8b-instant").strip()

    print(f"[DEBUG] API key present: {bool(api_key)} | API url present: {bool(api_url)} | Model: {api_model}")
    if not api_key or not api_url:
        print("[DEBUG] Missing API key or URL.")
        return None

    system_prompt = (
        "You are an expert food safety assistant. Answer user questions about food spoilage, allergy risks, storage tips, and healthy diet suggestions in a clear, concise, and practical manner. Keep answers short (1-3 lines) and easy to understand."
    )

    import time
    user_prompt = (
        f"Question: {question}\n"
        f"Latest context JSON: {json.dumps(context, ensure_ascii=True)}\n"
        f"Request timestamp: {time.time()}\n"
        "Answer briefly in 1-3 lines."
    )

    payload = {
        "model": api_model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        "temperature": 0.2,
    }

    body = json.dumps(payload).encode("utf-8")
    req = urlrequest.Request(
        api_url,
        data=body,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}",
        },
    )

    print("[Assistant API] Payload sent:", json.dumps(payload, indent=2))
    try:
        with urlrequest.urlopen(req, timeout=20) as resp:
            raw = resp.read().decode("utf-8")
            print("[Assistant API] Raw response:", raw)
            data = json.loads(raw)
            choices = data.get("choices") or []
            if choices:
                msg = choices[0].get("message") or {}
                answer = str(msg.get("content") or "").strip()
                print("[DEBUG] Groq API answer:", answer)
                if not answer:
                    return None
                lower = answer.lower()
                if (
                    "ask about allergy risk" in lower
                    or lower.startswith("ask briefly")
                    or "i can help with freshness" in lower
                ):
                    return None
                return answer
    except Exception as e:
        print("[Assistant API] Error:", repr(e))
        return None

    return None


@app.post("/assistant")
def assistant(request: AssistantRequest):
    print("[DEBUG] /assistant endpoint called with question:", request.question)
    context = request.context or {}
    # Always use the system prompt for chat answers
    external_answer = _assistant_via_external_api(request.question, context)
    print("[DEBUG] external_answer:", external_answer)
    if external_answer:
        return {"answer": external_answer}
    return {"answer": "No answer available from assistant."}

@app.post("/predict")
async def predict(
    file: UploadFile = File(...),
    mode: Literal["unpacked", "packed"] = Form(...),
    allergies: str | None = Form(None),
    user_id: int = Form(default=1),
    db: Session = Depends(get_db),
):
    file_path = os.path.join(UPLOAD_FOLDER, file.filename)

    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)


    try:
        result = handle_prediction(file_path, mode, allergies)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

    # Only enforce ingredient check for packed mode
    if (
        mode == "packed"
        and (
            not isinstance(result, dict)
            or "ingredients" not in result
            or not result["ingredients"]
            or (isinstance(result["ingredients"], list) and len(result["ingredients"]) == 0)
        )
    ):
        raise HTTPException(status_code=400, detail="Ingredients not detected. Please upload a clearer image of the label.")

    if isinstance(result, dict) and "error" in result:
        raise HTTPException(status_code=400, detail=result["error"])

    try:
        _ensure_user_exists(db, user_id)
    except SQLAlchemyError as exc:
        raise HTTPException(status_code=500, detail=f"Database error: {exc}") from exc

    stored_product_name = result.get("product_name")
    if not stored_product_name and result.get("food"):
        food_name = str(result.get("food")).strip()
        status = str(result.get("status", "")).strip()
        stored_product_name = f"{food_name} ({status})" if status else food_name
    if not stored_product_name:
        stored_product_name = "Unknown"

    # Save to database
    scan_record = ScanHistory(
        user_id=user_id,
        product_name=stored_product_name,
        ingredients=json.dumps(result.get("ingredients", [])),
        contains=json.dumps(result.get("contains", [])),
        matched_allergens=json.dumps(result.get("matched_allergens", [])),
        is_allergy_risk=result.get("is_allergy_risk", False),
        mode=mode,
        confidence_score=result.get("confidence", None),
        image_path=file_path,
    )
    db.add(scan_record)
    try:
        db.commit()
        db.refresh(scan_record)
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Database error: {exc}") from exc

    response_payload = dict(result)
    response_payload["scan_id"] = scan_record.id
    response_payload["saved_to_postgresql"] = True
    response_payload["database_message"] = f"Scan stored in PostgreSQL with id {scan_record.id}."

    return response_payload


@app.get("/get-scans")
def get_scans(user_id: int = 1, db: Session = Depends(get_db)):
    """Get all scans for a user"""
    scans = db.query(ScanHistory).filter(ScanHistory.user_id == user_id).all()
    
    result = []
    for scan in scans:
        result.append({
            "id": scan.id,
            "product_name": scan.product_name,
            "ingredients": _safe_json_list(scan.ingredients),
            "contains": _safe_json_list(scan.contains),
            "matched_allergens": _safe_json_list(scan.matched_allergens),
            "is_allergy_risk": scan.is_allergy_risk,
            "mode": scan.mode,
            "confidence_score": scan.confidence_score,
            "image_path": scan.image_path,
            "image_url": f"/uploads/{Path(scan.image_path).name}" if scan.image_path else None,
            "created_at": scan.created_at.isoformat(),
        })
    
    return {"user_id": user_id, "total_scans": len(result), "scans": result}


@app.get("/get-scans/{scan_id}")
def get_scan_by_id(scan_id: int, db: Session = Depends(get_db)):
    """Get a specific scan by ID"""
    scan = db.query(ScanHistory).filter(ScanHistory.id == scan_id).first()
    
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")
    
    return {
        "id": scan.id,
        "product_name": scan.product_name,
        "ingredients": _safe_json_list(scan.ingredients),
        "contains": _safe_json_list(scan.contains),
        "matched_allergens": _safe_json_list(scan.matched_allergens),
        "is_allergy_risk": scan.is_allergy_risk,
        "mode": scan.mode,
        "confidence_score": scan.confidence_score,
        "image_path": scan.image_path,
        "image_url": f"/uploads/{Path(scan.image_path).name}" if scan.image_path else None,
        "created_at": scan.created_at.isoformat(),
    }


@app.get("/get-allergen-risks")
def get_allergen_risks(user_id: int = 1, db: Session = Depends(get_db)):
    """Get only high-risk scans (is_allergy_risk=True)"""
    scans = db.query(ScanHistory).filter(
        ScanHistory.user_id == user_id,
        ScanHistory.is_allergy_risk == True
    ).all()
    
    result = []
    for scan in scans:
        result.append({
            "id": scan.id,
            "product_name": scan.product_name,
            "matched_allergens": _safe_json_list(scan.matched_allergens),
            "created_at": scan.created_at.isoformat(),
        })
    
    return {"user_id": user_id, "risk_count": len(result), "risky_scans": result}


@app.get("/metrics")
def get_metrics(user_id: int = 1, db: Session = Depends(get_db)):
    scans = db.query(ScanHistory).filter(ScanHistory.user_id == user_id).all()

    mode_counter = Counter(scan.mode or "unknown" for scan in scans)
    risk_counter = Counter("risk" if scan.is_allergy_risk else "safe" for scan in scans)

    status_counter = Counter()
    for scan in scans:
        name = (scan.product_name or "").lower()
        if "(fresh)" in name:
            status_counter["fresh"] += 1
        elif "(spoiled)" in name:
            status_counter["spoiled"] += 1
        elif scan.mode == "packed":
            status_counter["packed"] += 1
        else:
            status_counter["unknown"] += 1

    confusion_matrix = {
        "fresh": {
            "fresh": status_counter["fresh"],
            "spoiled": 0,
        },
        "spoiled": {
            "fresh": 0,
            "spoiled": status_counter["spoiled"],
        },
    }

    metrics = {
        "total_scans": len(scans),
        "mode_counts": dict(mode_counter),
        "risk_counts": dict(risk_counter),
        "status_counts": dict(status_counter),
    }

    return {
        "user_id": user_id,
        "metrics": metrics,
        "confusion_matrix": confusion_matrix,
    }

@app.get("/analytics")
def analytics(user_id: int = 1, db: Session = Depends(get_db)):
    """Return scan statistics for dashboard analytics (most scanned foods, spoilage rates, allergy risk trends)."""
    scans = db.query(ScanHistory).filter(ScanHistory.user_id == user_id).all()
    
    # Most scanned foods
    food_counter = Counter((scan.product_name or "Unknown").lower() for scan in scans)
    most_scanned = food_counter.most_common(10)

    # Spoilage rates
    status_counter = Counter()
    for scan in scans:
        name = (scan.product_name or "").lower()
        if "(fresh)" in name:
            status_counter["fresh"] += 1
        elif "(spoiled)" in name:
            status_counter["spoiled"] += 1
        elif scan.mode == "packed":
            status_counter["packed"] += 1
        else:
            status_counter["unknown"] += 1

    # Allergy risk trends
    allergy_risk_count = sum(1 for scan in scans if scan.is_allergy_risk)
    total_scans = len(scans)
    allergy_risk_rate = (allergy_risk_count / total_scans) if total_scans else 0

    return {
        "user_id": user_id,
        "total_scans": total_scans,
        "most_scanned": most_scanned,
        "spoilage_rates": dict(status_counter),
        "allergy_risk_count": allergy_risk_count,
        "allergy_risk_rate": round(allergy_risk_rate, 3),
    }

@app.get("/export-scans")
def export_scans(user_id: int = 1, db: Session = Depends(get_db)):
    """Export all scans for a user as CSV."""
    scans = db.query(ScanHistory).filter(ScanHistory.user_id == user_id).all()
    
    output = StringIO()
    writer = csv.writer(output)
    # Write header
    writer.writerow([
        "id", "product_name", "ingredients", "contains", "matched_allergens", "is_allergy_risk", "mode", "confidence_score", "image_path", "created_at"
    ])
    for scan in scans:
        writer.writerow([
            scan.id,
            scan.product_name,
            scan.ingredients,
            scan.contains,
            scan.matched_allergens,
            scan.is_allergy_risk,
            scan.mode,
            scan.confidence_score,
            scan.image_path,
            scan.created_at.isoformat() if scan.created_at else ""
        ])
    output.seek(0)
    return StreamingResponse(output, media_type="text/csv", headers={"Content-Disposition": "attachment; filename=scans.csv"})