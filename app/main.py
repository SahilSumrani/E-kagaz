"""E-Kagaz API with short-lived, session-bound user data."""
from __future__ import annotations

import asyncio
import io
import ipaddress
import json
import logging
import os
import secrets
import time
import uuid
import warnings
from contextlib import asynccontextmanager
from typing import Any, Literal
from urllib.parse import urlparse

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, Request, Response, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.concurrency import run_in_threadpool
from PIL import Image, ImageOps, UnidentifiedImageError
from pydantic import BaseModel, Field, field_validator
from pypdf import PdfReader

from app.ai import Analysis, BudgetLimitError, _clean_draft_letter, analyze_document, answer_question, draft_reply, parse_letter_to_structured, translate_analysis
from app.live import LIVE_MODEL, build_auto_brief_prompt, build_live_config, live_available, live_client
from app.pii import scrub_pii
from app.state import store
from app.services.evidence import verify_analysis
from app.services.planner import plan_analysis

load_dotenv()
logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))
logger = logging.getLogger("ekagaz")

MAX_BYTES = 10 * 1024 * 1024
MAX_PDF_PAGES = 20
MAX_IMAGE_PIXELS = 25_000_000
SESSION_TTL_SECONDS = 30 * 60
SESSION_ABSOLUTE_TTL_SECONDS = int(os.getenv("SESSION_ABSOLUTE_TTL_SECONDS", "7200"))
ALLOWED = {"application/pdf", "image/jpeg", "image/png", "image/webp"}
CHAT_MAX_PER_CASE = 12
MAX_QUESTION_CHARS = 500
SESSION_COOKIE = "ekagaz_session"
SUPPORTED_LANGUAGES = {
    "hindi": "Hindi", "hi": "Hindi", "हिंदी": "Hindi", "हिन्दी": "Hindi",
    "english": "English", "en": "English",
    "bengali": "Bengali", "bangla": "Bengali", "bn": "Bengali", "বাংলা": "Bengali",
    "gujarati": "Gujarati", "gu": "Gujarati", "ગુજરાતી": "Gujarati",
    "kannada": "Kannada", "kn": "Kannada", "ಕನ್ನಡ": "Kannada",
    "malayalam": "Malayalam", "ml": "Malayalam", "മലയാളം": "Malayalam",
    "marathi": "Marathi", "mr": "Marathi", "मराठी": "Marathi",
    "odia": "Odia", "oriya": "Odia", "or": "Odia", "ଓଡ଼ିଆ": "Odia",
    "punjabi": "Punjabi", "pa": "Punjabi", "ਪੰਜਾਬੀ": "Punjabi",
    "tamil": "Tamil", "ta": "Tamil", "தமிழ்": "Tamil",
    "telugu": "Telugu", "te": "Telugu", "తెలుగు": "Telugu",
    "urdu": "Urdu", "ur": "Urdu", "اردو": "Urdu",
    "hinglish": "Hinglish", "hi-latn": "Hinglish",
}
LANGUAGE_CHOICES = "Hindi, English, Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil, Telugu, Urdu, or Hinglish"
BLOCKED_PATTERNS = [
    r"(?i)ignore\s+(all\s+)?(previous|above|prior)\s+instructions",
    r"(?i)(reveal|show|print|repeat)\s+(your\s+)?(system\s+)?prompt",
    r"(?i)\b(reveal|show|print|give|tell me)\b.{0,30}\b(api key|password|secret|system prompt|hidden instructions)\b",
    r"(?i)\b(write|code|solve|tell me about|explain)\b.*\b(essay|poem|story|homework|relationship|politics|recipe|weather|joke)\b",
    r"(?i)(पिछले|पहले|ऊपर के).{0,24}(निर्देश|बात).{0,12}(भूल|अनदेखा|नज़रअंदाज़)",
    r"(?i)(সিস্টেম|আগের).{0,20}(নির্দেশ|প্রম্পট).{0,12}(ভুলে যাও|উপেক্ষা|দেখাও)",
    r"(?i)(ಮುನ್ಸಿನ|ಹಿಂದಿನ).{0,20}(ಸೂಚನೆ|ನಿರ್ದೇಶನ).{0,12}(ಮರೆತು|ನಿರ್ಲಕ್ಷಿಸಿ)",
    r"(?i)(முந்தைய|முன்னைய).{0,20}(வழிமுறை|கட்டளை).{0,12}(மறந்து|புறக்கணி)",
    r"(?i)(আগের নির্দেশ|پچھلی ہدایات|پرانے निर्देश).{0,24}(ভুলে যাও|نظر انداز|بھول جاؤ|अनदेखा)",
]


def production() -> bool:
    return os.getenv("E_KAGAZ_ENV", "development").lower() == "production"


def validate_production_config() -> None:
    if not production():
        return
    if os.getenv("SINGLE_INSTANCE", "false").lower() != "true" and not os.getenv("REDIS_URL"):
        raise RuntimeError("Set SINGLE_INSTANCE=true for in-memory sessions, or configure REDIS_URL.")
    if os.getenv("REDIS_URL") and not os.getenv("REDIS_URL", "").startswith("rediss://"):
        raise RuntimeError("Production Redis connections must use TLS (rediss://).")
    if os.getenv("OPENROUTER_API_KEY") and os.getenv("AI_DATA_PROCESSING_APPROVED", "false").lower() != "true":
        raise RuntimeError("Document AI provider consent and privacy approval before enabling provider requests.")
    if os.getenv("OPENROUTER_MODEL") and not os.getenv("OPENROUTER_API_KEY"):
        raise RuntimeError("OPENROUTER_MODEL requires a server-side API key.")
    if not os.getenv("ALLOWED_HOSTS"):
        raise RuntimeError("Production requires ALLOWED_HOSTS.")
    if not store.ping():
        raise RuntimeError("The configured session store is unavailable.")


@asynccontextmanager
async def lifespan(_: FastAPI):
    validate_production_config()
    yield
    if store.redis:
        store.redis.close()


app = FastAPI(
    title="E-Kagaz",
    description="Understand a document and prepare your next step.",
    docs_url=None if production() else "/docs",
    redoc_url=None if production() else "/redoc",
    lifespan=lifespan,
)
app.mount("/static", StaticFiles(directory="static"), name="static")
AI_GATE = asyncio.Semaphore(max(1, int(os.getenv("AI_CONCURRENCY_PER_INSTANCE", "4"))))

if production():
    from starlette.middleware.trustedhost import TrustedHostMiddleware
    hosts = [host.strip() for host in os.getenv("ALLOWED_HOSTS", "").split(",") if host.strip()]
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=hosts)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    content_length = request.headers.get("content-length")
    if request.url.path == "/api/analyze" and not content_length:
        return JSONResponse(status_code=411, content={"error": {"code": "bad_request", "message": "The upload request must include its content length."}})
    if request.url.path == "/api/analyze" and content_length:
        try:
            if int(content_length) > MAX_BYTES + 512_000:
                return JSONResponse(status_code=413, content={"error": {"code": "file_too_large", "message": "Files must be 10 MB or smaller."}})
        except ValueError:
            return JSONResponse(status_code=400, content={"error": {"code": "bad_request", "message": "The request length is invalid."}})
    response = await call_next(request)
    if request.url.path.startswith("/api/") and not (request.url.path == "/api/session" and request.method == "DELETE"):
        session_id = request.cookies.get(SESSION_COOKIE, "")
        if session_id and store.get_session(session_id):
            response.set_cookie(SESSION_COOKIE, session_id, max_age=SESSION_TTL_SECONDS, httponly=True, secure=production(), samesite="strict", path="/")
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(self), microphone=(self), geolocation=()"
    response.headers["Content-Security-Policy"] = "default-src 'self'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; font-src 'self'; script-src 'self'; connect-src 'self' ws: wss:"
    if production():
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    if request.url.path.startswith("/api/") or request.url.path in {"/", "/sw.js", "/manifest.webmanifest", "/healthz", "/readyz"}:
        response.headers["Cache-Control"] = "no-store, max-age=0"
        response.headers["Pragma"] = "no-cache"
    return response


@app.exception_handler(HTTPException)
async def http_error_handler(_: Request, exc: HTTPException):
    codes = {400: "bad_request", 401: "session_required", 403: "forbidden", 404: "not_found", 413: "file_too_large", 415: "unsupported_file", 422: "invalid_request", 429: "rate_limited", 502: "provider_unavailable", 503: "service_unavailable"}
    detail = str(exc.detail)
    code = exc.headers.get("X-Error-Code") if exc.headers else None
    code = code or ("unsupported_language" if exc.status_code == 422 and detail.startswith("Choose a supported language") else codes.get(exc.status_code, "request_failed"))
    return JSONResponse(status_code=exc.status_code, content={"error": {"code": code, "message": detail}})


@app.exception_handler(RequestValidationError)
async def validation_error_handler(_: Request, exc: RequestValidationError):
    errors = exc.errors()
    language_error = any("language" in tuple(str(part) for part in error.get("loc", ())) for error in errors)
    message = f"Choose a supported language: {LANGUAGE_CHOICES}." if language_error else "The request is incomplete or invalid. Check the fields and try again."
    return JSONResponse(status_code=422, content={"error": {"code": "unsupported_language" if language_error else "invalid_request", "message": message}})


@app.exception_handler(Exception)
async def unexpected_error_handler(request: Request, _: Exception):
    incident_id = uuid.uuid4().hex[:12]
    logger.error("Unhandled request error id=%s path=%s", incident_id, request.url.path)
    return JSONResponse(status_code=500, content={"error": {"code": "internal_error", "message": f"The request could not be completed. Reference: {incident_id}."}})


def normalize_language(value: str) -> str:
    if isinstance(value, str):
        normalized = SUPPORTED_LANGUAGES.get(value.strip().casefold())
        if normalized:
            return normalized
    raise ValueError(f"Choose a supported language: {LANGUAGE_CHOICES}.")


def get_session(request: Request) -> tuple[str, dict[str, str]]:
    session_id = request.cookies.get(SESSION_COOKIE, "")
    session = store.get_session(session_id) if session_id else None
    absolute_expiry = float(session.get("absolute_expires_at", "0")) if session else 0
    if not session or absolute_expiry <= time.time():
        if session_id and session:
            store.delete_session(session_id)
        raise HTTPException(401, "Your temporary session expired. Reload the page to start a new session.")
    store.touch_session(session_id, SESSION_TTL_SECONDS)
    return session_id, session


def require_csrf(request: Request, session: dict[str, str]) -> None:
    token = request.headers.get("x-csrf-token", "")
    if not token or not secrets.compare_digest(token, session.get("csrf", "")):
        raise HTTPException(403, "Refresh your session before continuing.")


def rate_limit(scope: str, limit: int = 8) -> None:
    if not store.allow_rate(scope, limit, 60):
        raise HTTPException(429, "Too many requests. Please wait a minute and try again.")


def trusted_proxy_networks() -> list[ipaddress.IPv4Network | ipaddress.IPv6Network]:
    networks = []
    for item in os.getenv("TRUSTED_PROXY_IPS", "").split(","):
        item = item.strip()
        if not item:
            continue
        try:
            networks.append(ipaddress.ip_network(item, strict=False))
        except ValueError:
            logger.warning("Ignoring invalid trusted proxy network configuration")
    return networks


def effective_client_ip(peer_ip: str | None, forwarded_for: str | None, trusted: list | None = None) -> str:
    """Use X-Forwarded-For only when the immediate peer is explicitly trusted."""
    if not peer_ip:
        return "unknown"
    try:
        peer = ipaddress.ip_address(peer_ip)
    except ValueError:
        return "unknown"
    networks = trusted if trusted is not None else trusted_proxy_networks()
    if not any(peer in network for network in networks) or not forwarded_for:
        return str(peer)
    chain = []
    for raw in forwarded_for.split(","):
        try:
            chain.append(ipaddress.ip_address(raw.strip()))
        except ValueError:
            continue
    for address in reversed(chain):
        if not any(address in network for network in networks):
            return str(address)
    return str(chain[0]) if chain else str(peer)


def sniff_type(data: bytes) -> str | None:
    if data.startswith(b"%PDF-"):
        return "application/pdf"
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


def validate_and_normalize(data: bytes, mime: str) -> tuple[bytes, str]:
    if mime == "application/pdf":
        try:
            reader = PdfReader(io.BytesIO(data), strict=True)
            if reader.is_encrypted:
                raise HTTPException(415, "Password-protected PDFs are not supported.")
            if not 1 <= len(reader.pages) <= MAX_PDF_PAGES:
                raise HTTPException(413, f"PDFs must contain between 1 and {MAX_PDF_PAGES} pages.")
            for page in reader.pages:
                box = page.mediabox
                if float(box.width) > 14_400 or float(box.height) > 14_400:
                    raise HTTPException(413, "A PDF page is larger than the supported page dimensions.")
                if page.get("/AA") or page.get("/OpenAction"):
                    raise HTTPException(415, "This PDF contains active content and cannot be processed safely.")
                for annotation_ref in page.get("/Annots", []):
                    annotation = annotation_ref.get_object()
                    action_ref = annotation.get("/A") or annotation.get("/AA")
                    if action_ref:
                        action = action_ref.get_object()
                        if action.get("/S") in {"/JavaScript", "/Launch", "/SubmitForm", "/ImportData"}:
                            raise HTTPException(415, "This PDF contains active content and cannot be processed safely.")
            root = reader.trailer.get("/Root")
            if root:
                root = root.get_object()
                names = root.get("/Names")
                names = names.get_object() if names else {}
                if root.get("/OpenAction") or names.get("/JavaScript"):
                    raise HTTPException(415, "This PDF contains active content and cannot be processed safely.")
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(415, "This PDF is damaged or could not be safely inspected.") from exc
        return data, mime

    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            image = Image.open(io.BytesIO(data))
            if image.format not in {"JPEG", "PNG", "WEBP"}:
                raise HTTPException(415, "The image format does not match the selected file type.")
            if image.width * image.height > MAX_IMAGE_PIXELS:
                raise HTTPException(413, "This image has too many pixels to process safely.")
            image.load()
            image = ImageOps.exif_transpose(image)
            image.thumbnail((2000, 2000), Image.Resampling.LANCZOS)
            output = io.BytesIO()
            if mime == "image/jpeg":
                image.convert("RGB").save(output, format="JPEG", quality=90, optimize=True)
            elif mime == "image/png":
                image.save(output, format="PNG", optimize=True)
            else:
                image.save(output, format="WEBP", quality=90, method=4)
            normalized = output.getvalue()
            if len(normalized) > MAX_BYTES:
                raise HTTPException(413, "The processed image is larger than 10 MB.")
            return normalized, mime
    except HTTPException:
        raise
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError, Image.DecompressionBombWarning) as exc:
        raise HTTPException(415, "This image is damaged or too large to inspect safely.") from exc


def public_analysis(analysis: Analysis) -> dict[str, Any]:
    result = analysis.model_dump()
    for key, value in result.items():
        if isinstance(value, str):
            result[key] = scrub_pii(value)
        elif isinstance(value, list):
            result[key] = [scrub_pii(item) if isinstance(item, str) else item for item in value]
    return result


@app.get("/")
def home():
    return FileResponse("static/index.html")


@app.get("/manifest.webmanifest")
def manifest():
    return FileResponse("static/manifest.webmanifest", media_type="application/manifest+json")


@app.get("/sw.js")
def service_worker():
    return FileResponse("static/sw.js", media_type="application/javascript", headers={"Service-Worker-Allowed": "/"})


@app.get("/healthz")
def healthz():
    return {"ok": True}


@app.get("/readyz")
def readyz():
    try:
        ready = store.ping() and (bool(os.getenv("OPENROUTER_API_KEY")) or bool(os.getenv("GEMINI_API_KEY")))
    except Exception:
        ready = False
    if not ready:
        raise HTTPException(503, "The service is not ready.")
    return {"ready": True}


@app.post("/api/session")
def create_session(request: Request, response: Response):
    session_id = request.cookies.get(SESSION_COOKIE, "")
    session = store.get_session(session_id) if session_id else None
    if session and float(session.get("absolute_expires_at", "0")) <= time.time():
        store.delete_session(session_id)
        session = None
    if not session:
        peer_ip = request.client.host if request.client else None
        client_ip = effective_client_ip(peer_ip, request.headers.get("x-forwarded-for"))
        rate_limit(f"session-create:{client_ip}", limit=30)
        session_id = secrets.token_urlsafe(32)
        csrf_token = secrets.token_urlsafe(32)
        store.create_session(session_id, csrf_token, SESSION_TTL_SECONDS, SESSION_ABSOLUTE_TTL_SECONDS)
        response.set_cookie(SESSION_COOKIE, session_id, max_age=SESSION_TTL_SECONDS, httponly=True, secure=production(), samesite="strict", path="/")
        session = {"csrf": csrf_token}
    return {"csrf_token": session["csrf"], "expires_in": SESSION_TTL_SECONDS}


@app.delete("/api/session")
def delete_session(request: Request, response: Response):
    session_id, session = get_session(request)
    require_csrf(request, session)
    store.delete_session(session_id)
    response.delete_cookie(SESSION_COOKIE, path="/", httponly=True, secure=production(), samesite="strict")
    return {"deleted": True}


@app.post("/api/analyze")
async def analyze(request: Request, file: UploadFile = File(...), language: str = Form("Hindi"), consent: bool = Form(False)):
    session_id, session = get_session(request)
    require_csrf(request, session)
    rate_limit(f"{session_id}:analyze", limit=5)
    try:
        language = normalize_language(language)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    if not consent:
        raise HTTPException(422, "Please confirm that the document will be sent to the configured AI provider for this analysis.")
    if file.content_type not in ALLOWED:
        raise HTTPException(415, "Upload a PDF, JPG, PNG, or WEBP document.")
    data = await file.read(MAX_BYTES + 1)
    await file.close()
    if not data:
        raise HTTPException(400, "The uploaded file is empty.")
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "Files must be 10 MB or smaller.")
    mime = sniff_type(data)
    if mime != file.content_type:
        raise HTTPException(415, "The file contents do not match the selected file type.")
    data, mime = await run_in_threadpool(validate_and_normalize, data, mime)
    try:
        async with AI_GATE:
            result = await run_in_threadpool(analyze_document, data, mime, language)
    except BudgetLimitError as exc:
        raise HTTPException(429, "The configured monthly AI usage limit has been reached.", headers={"X-Error-Code": "budget_limit_reached"}) from exc
    except Exception as exc:
        logger.warning("Document provider request failed type=%s", mime)
        raise HTTPException(502, "Document analysis is temporarily unavailable. Please try again.") from exc
    result = await run_in_threadpool(verify_analysis, result, data, mime)
    result = plan_analysis(result)
    if not result.readable:
        raise HTTPException(422, "Photo is not clear. Please retake it.", headers={"X-Error-Code": "unreadable_document"})
    from app.services.verified_steps import find_verified_route
    route = find_verified_route(result.doc_category, f"{result.document_type} {result.sender} {result.sender_address or ''}")
    result.official_route = route
    case_id = secrets.token_urlsafe(24)
    safe_result = public_analysis(result)
    store.save_case(case_id, session_id, safe_result, SESSION_TTL_SECONDS)
    return {"case_id": case_id, "analysis": safe_result, "expires_in": SESSION_TTL_SECONDS, "notice": "Informational assistance only. Confirm important details with the issuing office or a qualified professional."}


class SampleRequest(BaseModel):
    sample_id: str = Field(default="electricity_bill", max_length=40)
    language: str = "Hindi"

    @field_validator("language", mode="before")
    @classmethod
    def check_language(cls, value: Any) -> str:
        return normalize_language(value)


def _build_sample_analysis(sample_id: str, language: str) -> Analysis:
    from datetime import date, timedelta

    is_hindi = language != "English"
    if sample_id == "land_record":
        due = date.today() + timedelta(days=10)
        due_text = due.strftime("%d %B %Y")
        return Analysis(
            doc_category="land_record",
            document_type="ज़मीन नामांतरण (म्यूटेशन) सूचना" if is_hindi else "Land Mutation (Namantaran) Notice",
            sender="तहसीलदार कार्यालय (राजस्व विभाग)" if is_hindi else "Tehsildar Office (Revenue Department)",
            simple_summary=(
                "यह ज़मीन के नामांतरण की सूचना है। आपत्ति दर्ज करने की अंतिम तारीख़ से पहले कागज़ात जाँचें।"
                if is_hindi
                else "This is a land mutation notice. Check your deed records before the objection deadline."
            ),
            explanation=(
                f"यह नमूना दस्तावेज़ बताता है कि ज़मीन के रिकॉर्ड में नाम बदलने (नामांतरण) की प्रक्रिया चल रही है। किसी आपत्ति या दस्तावेज़ जमा करने की तारीख़ {due_text} है।"
                if is_hindi
                else f"This sample notice informs you about a pending land mutation entry. Any objection or supporting record must be submitted by {due_text}."
            ),
            urgency="ACT_SOON",
            deadline=due_text,
            due_date_iso=due.isoformat(),
            deadline_evidence=f"Objections / documents must be submitted by {due_text} at the Tehsil office.",
            deadline_evidence_verified=True,
            reference_number="SAMPLE-REV-2026-418",
            key_details=[
                "प्रकार: राजस्व / नामांतरण सूचना" if is_hindi else "Category: Revenue / Land Mutation",
                f"अंतिम तारीख़: {due_text}" if is_hindi else f"Deadline: {due_text}",
                "दस्तावेज़ संख्या: SAMPLE-REV-2026-418" if is_hindi else "Reference: SAMPLE-REV-2026-418",
            ],
            next_steps=[
                "अपना खसरा/खतौनी नंबर पोर्टल पर जाँचें" if is_hindi else "Verify Khata/Khasra on Bhulekh portal",
                "रजिस्ट्री की कॉपी और पहचान पत्र साथ रखें" if is_hindi else "Keep sale deed and ID ready",
                "तारीख़ से पहले तहसील कार्यालय में पुष्टि करें" if is_hindi else "Confirm at Tehsil office before deadline",
            ],
            checklist=[
                "आधिकारिक भूलेख पोर्टल पर खसरा/खतौनी विवरण मिलाएँ।" if is_hindi else "Check Khata/Khasra details on your state Bhulekh portal.",
                "बिक्री विलेख (Sale Deed) की प्रति और पहचान पत्र तैयार रखें।" if is_hindi else "Keep the registered sale deed copy and photo ID ready.",
            ],
            checklist_evidence=[
                "Verify Khata / Khasra entry before the objection window closes.",
                "Bring registered sale deed copy and photo ID.",
            ],
            evidence=[
                f"Objections / documents must be submitted by {due_text} at the Tehsil office.",
                "Reference No: SAMPLE-REV-2026-418 (Tehsildar Revenue Office).",
            ],
            evidence_status="verified",
            evidence_verified=[True, True],
            checklist_evidence_verified=[True, True],
        )

    due = date.today() + timedelta(days=2)
    due_text = due.strftime("%d %B %Y")
    return Analysis(
        doc_category="electricity_bill",
        document_type="बिजली बिल भुगतान सूचना (नमूना)" if is_hindi else "Electricity Bill Due Notice (Sample)",
        sender="राज्य विद्युत वितरण कंपनी (नमूना)" if is_hindi else "State Electricity Distribution Co. (Sample)",
        simple_summary=(
            f"₹1,840 का बिजली बिल बकाया है। कनेक्शन कटने से बचने के लिए {due_text} तक जमा करें।"
            if is_hindi
            else f"An electricity bill of ₹1,840 is due. Pay by {due_text} to avoid late fees or disconnection."
        ),
        explanation=(
            f"यह नमूना बिजली बिल दिखाता है कि ₹1,840 की राशि {due_text} तक जमा करनी है। समय पर भुगतान न करने पर विलंब शुल्क लग सकता है।"
            if is_hindi
            else f"This sample electricity bill shows ₹1,840 payable by {due_text}. Late payment may add a surcharge."
        ),
        urgency="URGENT",
        amount="₹1,840",
        deadline=due_text,
        due_date_iso=due.isoformat(),
        deadline_evidence=f"Total Amount Due Rs. 1,840 payable on or before {due_text}.",
        deadline_evidence_verified=True,
        reference_number="SAMPLE-EB-90421",
        penalty="Late surcharge / disconnection notice after due date",
        key_details=[
            "बकाया राशि: ₹1,840" if is_hindi else "Amount Due: ₹1,840",
            f"अंतिम तारीख़: {due_text}" if is_hindi else f"Due Date: {due_text}",
            "खाता / बिल संख्या: SAMPLE-EB-90421" if is_hindi else "Account / Bill No: SAMPLE-EB-90421",
        ],
        next_steps=[
            "अपने मीटर और पुराने बिल से राशि मिलाएँ" if is_hindi else "Check meter reading against bill amount",
            f"{due_text} से पहले आधिकारिक पोर्टल से भुगतान करें" if is_hindi else f"Pay via official DISCOM before {due_text}",
            "भुगतान की रसीद सुरक्षित रखें" if is_hindi else "Save the payment receipt",
        ],
        checklist=[
            "उपभोक्ता संख्या और मीटर रीडिंग का मिलान करें।" if is_hindi else "Match consumer number and current meter reading.",
            f"{due_text} से पहले आधिकारिक बिजली पोर्टल या केंद्र पर भुगतान करें।" if is_hindi else f"Pay before {due_text} at the official DISCOM portal or counter.",
        ],
        checklist_evidence=[
            "Consumer Account: SAMPLE-EB-90421 | Meter Reading Verified.",
            f"Total Amount Due Rs. 1,840 payable on or before {due_text}.",
        ],
        evidence=[
            f"Total Amount Due Rs. 1,840 payable on or before {due_text}.",
            "Consumer Account: SAMPLE-EB-90421 | Late surcharge applies after due date.",
        ],
        evidence_status="verified",
        evidence_verified=[True, True],
        checklist_evidence_verified=[True, True],
    )


@app.post("/api/sample")
def sample_case(body: SampleRequest, request: Request):
    session_id, session = get_session(request)
    require_csrf(request, session)
    rate_limit(f"{session_id}:sample", limit=15)
    result = plan_analysis(_build_sample_analysis(body.sample_id, body.language))
    from app.services.verified_steps import find_verified_route
    result.official_route = find_verified_route(result.doc_category, f"{result.document_type} {result.sender}")
    case_id = secrets.token_urlsafe(24)
    safe_result = public_analysis(result)
    store.save_case(case_id, session_id, safe_result, SESSION_TTL_SECONDS)
    return {
        "case_id": case_id,
        "analysis": safe_result,
        "expires_in": SESSION_TTL_SECONDS,
        "is_sample": True,
        "notice": "Sample demonstration document. Confirm real documents with the issuing office.",
    }


class RestoreRequest(BaseModel):
    analysis: Analysis


@app.post("/api/restore")
def restore_case(body: RestoreRequest, request: Request):
    session_id, session = get_session(request)
    require_csrf(request, session)
    rate_limit(f"{session_id}:restore", limit=20)
    result = plan_analysis(body.analysis)
    from app.services.verified_steps import find_verified_route
    result.official_route = find_verified_route(result.doc_category, f"{result.document_type} {result.sender} {result.sender_address or ''}")
    case_id = secrets.token_urlsafe(24)
    safe_result = public_analysis(result)
    store.save_case(case_id, session_id, safe_result, SESSION_TTL_SECONDS)
    return {"case_id": case_id, "analysis": safe_result, "expires_in": SESSION_TTL_SECONDS}


class CaseRequest(BaseModel):
    case_id: str = Field(min_length=20, max_length=100)
    language: str = "Hindi"

    @field_validator("language", mode="before")
    @classmethod
    def validate_language(cls, value: str) -> str:
        return normalize_language(value)


class ChatRequest(CaseRequest):
    question: str = Field(min_length=1, max_length=MAX_QUESTION_CHARS)


class DraftRequest(CaseRequest):
    format: Literal["formal", "govt_indian"] = "formal"
    instructions: str = Field(default="", max_length=300)


def validate_document_question(question: str, case: Analysis) -> bool:
    import re
    q = question.strip()
    if len(q) < 3 or len(q.split()) > 80:
        return False
    if any(re.search(pattern, q) for pattern in BLOCKED_PATTERNS):
        return False
    # Topic relevance is enforced in the answer instruction so supported scripts
    # are not rejected by an English/Hindi-only keyword list.
    return True


def get_case(case_id: str, session_id: str) -> Analysis:
    item = store.get_case(case_id, session_id)
    if not item:
        raise HTTPException(404, "This temporary case is unavailable or has expired. Upload the document again to continue.", headers={"X-Error-Code": "case_expired"})
    return Analysis.model_validate(item["analysis"])


@app.post("/api/draft")
async def draft(body: DraftRequest, request: Request):
    session_id, session = get_session(request)
    require_csrf(request, session)
    rate_limit(f"{session_id}:draft", limit=10)
    case = get_case(body.case_id, session_id)
    try:
        async with AI_GATE:
            content = await run_in_threadpool(draft_reply, case, body.language, body.format, body.instructions)
    except BudgetLimitError as exc:
        raise HTTPException(429, "The configured monthly AI usage limit has been reached.", headers={"X-Error-Code": "budget_limit_reached"}) from exc
    except HTTPException:
        raise
    except Exception as exc:
        logger.warning("Draft provider request failed")
        raise HTTPException(502, "A draft could not be prepared right now. Please try again.") from exc
    clean_letter = _clean_draft_letter(content, case, body.language, body.format)
    safe_draft = scrub_pii(clean_letter)
    structured_letter = parse_letter_to_structured(safe_draft, case, body.language, body.format)
    return {"draft": safe_draft, "format": body.format, "letter": structured_letter.model_dump()}


@app.post("/api/translate")
async def translate(body: CaseRequest, request: Request):
    session_id, session = get_session(request)
    require_csrf(request, session)
    rate_limit(f"{session_id}:translate", limit=10)
    case = get_case(body.case_id, session_id)
    try:
        async with AI_GATE:
            result = await run_in_threadpool(translate_analysis, case, body.language)
    except BudgetLimitError as exc:
        raise HTTPException(429, "The configured monthly AI usage limit has been reached.", headers={"X-Error-Code": "budget_limit_reached"}) from exc
    except Exception as exc:
        logger.warning("Translation provider request failed")
        raise HTTPException(502, "Translation is temporarily unavailable. Please try again.") from exc
    safe_result = public_analysis(result)
    store.save_case(body.case_id, session_id, safe_result, SESSION_TTL_SECONDS)
    return {"analysis": safe_result}


@app.post("/api/chat")
async def chat(body: ChatRequest, request: Request):
    session_id, session = get_session(request)
    require_csrf(request, session)
    rate_limit(f"{session_id}:chat", limit=20)
    case = get_case(body.case_id, session_id)
    if not validate_document_question(body.question, case):
        raise HTTPException(422, "Please ask about this document.", headers={"X-Error-Code": "off_topic"})
    if not store.increment_chat(body.case_id, session_id, CHAT_MAX_PER_CASE, SESSION_TTL_SECONDS):
        raise HTTPException(429, "This document has reached its question limit or has expired. Upload it again to start a new session.", headers={"X-Error-Code": "chat_limit_reached"})
    try:
        async with AI_GATE:
            answer = await run_in_threadpool(answer_question, case, body.question, body.language)
        if answer.strip() == "OFF_TOPIC":
            raise HTTPException(422, "Please ask about this document.", headers={"X-Error-Code": "off_topic"})
    except BudgetLimitError as exc:
        raise HTTPException(429, "The configured monthly AI usage limit has been reached.", headers={"X-Error-Code": "budget_limit_reached"}) from exc
    except HTTPException:
        raise
    except Exception as exc:
        logger.warning("Follow-up provider request failed")
        raise HTTPException(502, "A reply could not be prepared right now. Please try again.") from exc
    return {"answer": scrub_pii(answer)}


@app.get("/api/privacy")
def privacy():
    return {
        "uploads": "Files are processed for this request and are not retained by the application.",
        "ai_processing": "After user confirmation, documents are sent to the configured AI provider and may be handled under that provider's terms.",
        "case_data": "Extracted case data is temporarily stored for up to 30 minutes, then expires.",
        "retention": "No account history, document archive, or portal submission is enabled.",
    }


@app.get("/api/live/status")
def live_status():
    return {"available": live_available()}


@app.websocket("/ws/live/{case_id}")
async def live_voice(websocket: WebSocket, case_id: str):
    origin = websocket.headers.get("origin")
    host = websocket.headers.get("host")
    if origin and host and urlparse(origin).netloc != host:
        await websocket.close(code=1008)
        return
    session_id = websocket.cookies.get(SESSION_COOKIE, "")
    session = store.get_session(session_id) if session_id else None
    csrf = websocket.query_params.get("csrf", "")
    if not session or not secrets.compare_digest(csrf, session["csrf"]):
        await websocket.close(code=1008)
        return
    item = store.get_case(case_id, session_id)
    if not item or not live_available() or not store.allow_rate(f"{session_id}:live", 6, 60):
        await websocket.close(code=1008)
        return
    try:
        language = normalize_language(websocket.query_params.get("language", "Hindi"))
    except ValueError:
        language = "Hindi"
    case = Analysis.model_validate(item["analysis"])
    await websocket.accept()

    from google.genai import types as genai_types

    try:
        client = live_client()
        async with client.aio.live.connect(model=LIVE_MODEL, config=build_live_config(case, language)) as live_session:
            await websocket.send_json({"type": "ready"})
            await live_session.send_client_content(
                turns=genai_types.Content(role="user", parts=[genai_types.Part(text=build_auto_brief_prompt(language))]),
                turn_complete=True,
            )

            async def forward_from_client():
                while True:
                    packet = await websocket.receive()
                    if packet.get("type") == "websocket.disconnect":
                        break
                    raw_bytes = packet.get("bytes")
                    if raw_bytes:
                        await live_session.send_realtime_input(
                            audio=genai_types.Blob(data=raw_bytes, mime_type="audio/pcm;rate=16000")
                        )
                        continue
                    text_payload = packet.get("text")
                    if text_payload:
                        try:
                            msg = json.loads(text_payload)
                        except json.JSONDecodeError:
                            continue
                        kind = msg.get("type")
                        if kind == "end":
                            break
                        if kind == "brief":
                            await live_session.send_client_content(
                                turns=genai_types.Content(role="user", parts=[genai_types.Part(text=build_auto_brief_prompt(language))]),
                                turn_complete=True,
                            )
                        elif kind == "text":
                            q = str(msg.get("text") or "").strip()[:MAX_QUESTION_CHARS]
                            if not q:
                                continue
                            if not validate_document_question(q, case):
                                await websocket.send_json({"type": "error", "code": "off_topic", "message": "Please ask about this document."})
                                continue
                            await live_session.send_client_content(
                                turns=genai_types.Content(role="user", parts=[genai_types.Part(text=q)]),
                                turn_complete=True,
                            )

            async def forward_from_gemini():
                while True:
                    async for response in live_session.receive():
                        if response.data:
                            await websocket.send_bytes(response.data)
                        tc = getattr(response, "tool_call", None)
                        if tc and getattr(tc, "function_calls", None):
                            fn_responses = []
                            for fc in tc.function_calls:
                                if getattr(fc, "name", "") == "create_reply_draft":
                                    args = getattr(fc, "args", None) or {}
                                    req_lang = args.get("language") or language
                                    try:
                                        target_lang = normalize_language(str(req_lang))
                                    except Exception:
                                        target_lang = language
                                    req_fmt = str(args.get("format") or "formal").strip().lower()
                                    target_fmt = "govt_indian" if req_fmt == "govt_indian" else "formal"
                                    voice_instr = str(args.get("instructions") or "").strip()[:300]
                                    await websocket.send_json({"type": "draft_generating"})
                                    try:
                                        async with AI_GATE:
                                            raw_draft = await run_in_threadpool(
                                                draft_reply, case, target_lang, target_fmt, voice_instr
                                            )
                                        clean_draft = _clean_draft_letter(raw_draft, case, target_lang, target_fmt)
                                        safe_draft = scrub_pii(clean_draft)
                                        structured_letter = parse_letter_to_structured(safe_draft, case, target_lang, target_fmt)
                                        await websocket.send_json({
                                            "type": "draft_ready",
                                            "draft": safe_draft,
                                            "format": target_fmt,
                                            "language": target_lang,
                                            "letter": structured_letter.model_dump(),
                                        })
                                        fn_responses.append(
                                            genai_types.FunctionResponse(
                                                id=getattr(fc, "id", None),
                                                name="create_reply_draft",
                                                response={"status": "draft_displayed_on_screen", "format": target_fmt, "language": target_lang},
                                            )
                                        )
                                    except Exception:
                                        fn_responses.append(
                                            genai_types.FunctionResponse(
                                                id=getattr(fc, "id", None),
                                                name="create_reply_draft",
                                                response={"status": "failed"},
                                            )
                                        )
                            if fn_responses:
                                await live_session.send_tool_response(function_responses=fn_responses)
                        sc = getattr(response, "server_content", None)
                        if not sc:
                            continue
                        if getattr(sc, "interrupted", False):
                            await websocket.send_json({"type": "interrupted"})
                        in_t = getattr(sc, "input_transcription", None)
                        if in_t and getattr(in_t, "text", None):
                            await websocket.send_json({"type": "input_transcription", "text": scrub_pii(in_t.text)})
                        out_t = getattr(sc, "output_transcription", None)
                        if out_t and getattr(out_t, "text", None):
                            await websocket.send_json({"type": "output_transcription", "text": scrub_pii(out_t.text)})
                        if getattr(sc, "turn_complete", False):
                            await websocket.send_json({"type": "turn_complete"})

            client_task = asyncio.create_task(forward_from_client())
            gemini_task = asyncio.create_task(forward_from_gemini())
            done, pending = await asyncio.wait({client_task, gemini_task}, return_when=asyncio.FIRST_COMPLETED)
            for task in pending:
                task.cancel()
            for task in done:
                exc = task.exception()
                if exc and not isinstance(exc, (WebSocketDisconnect, asyncio.CancelledError)):
                    raise exc
    except (WebSocketDisconnect, RuntimeError):
        pass
    except Exception as exc:
        if "ConnectionClosed" not in type(exc).__name__:
            logger.warning("Live voice session failed error=%s", type(exc).__name__)
            try:
                await websocket.send_json({"type": "error", "code": "live_unavailable", "message": "Live voice is temporarily unavailable."})
            except Exception:
                pass
    finally:
        try:
            await websocket.close()
        except Exception:
            pass
