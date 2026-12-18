"""Evidence quote verification against extracted document text."""
from __future__ import annotations

import logging
import os
import shutil
import unicodedata
from io import BytesIO
from pathlib import Path
from typing import Iterable

from PIL import Image, ImageOps
from rapidfuzz import fuzz

logger = logging.getLogger("ekagaz.evidence")

MIN_PDF_EXTRACTED_CHARS = 120
MIN_PDF_PAGE_CHARS = 20
MIN_OCR_CHARS = 40
MAX_OCR_IMAGES_PER_PDF_PAGE = 4


def normalize_quote(value: str) -> str:
    normalized = unicodedata.normalize("NFKC", value).casefold()
    normalized = "".join(" " if unicodedata.category(char).startswith("P") else char for char in normalized)
    return " ".join(normalized.split())


def _match_threshold() -> int:
    try:
        return max(0, min(100, int(os.getenv("EVIDENCE_MATCH_THRESHOLD", "90"))))
    except ValueError:
        return 90


def match_quote(quote: str | None, pages: Iterable[str], *, complete: bool, threshold: int | None = None) -> tuple[bool | None, int | None]:
    if not quote or not quote.strip():
        return (False, None) if complete else (None, None)
    needle = normalize_quote(quote)
    if not needle:
        return (False, None) if complete else (None, None)
    cutoff = threshold if threshold is not None else _match_threshold()
    for page_number, page in enumerate(pages, start=1):
        haystack = normalize_quote(page)
        if haystack and fuzz.partial_ratio(needle, haystack) >= cutoff:
            return True, page_number
    return (False, None) if complete else (None, None)


def _tesseract_cmd() -> str | None:
    configured = os.getenv("TESSERACT_CMD", "").strip()
    if configured:
        resolved = shutil.which(configured)
        if resolved:
            return resolved
        return configured if Path(configured).exists() else None
    return shutil.which("tesseract")


def _ocr_image(image: Image.Image) -> str:
    cmd = _tesseract_cmd()
    if not cmd:
        return ""
    try:
        import pytesseract
    except ImportError:
        return ""

    pytesseract.pytesseract.tesseract_cmd = cmd
    prepared = ImageOps.exif_transpose(image)
    if prepared.mode not in {"RGB", "L"}:
        prepared = prepared.convert("RGB")
    lang = os.getenv("OCR_LANGUAGES", "hin+eng").strip() or "hin+eng"
    try:
        timeout = max(1, int(os.getenv("OCR_TIMEOUT_SECONDS", "15")))
    except ValueError:
        timeout = 15

    try:
        return pytesseract.image_to_string(prepared, lang=lang, timeout=timeout) or ""
    except pytesseract.TesseractError:
        if lang != "eng":
            try:
                return pytesseract.image_to_string(prepared, lang="eng", timeout=timeout) or ""
            except Exception:
                return ""
        return ""
    except Exception:
        logger.debug("OCR fallback failed; continuing as unverified")
        return ""


def _ocr_pdf_page(page: object) -> str:
    images = getattr(page, "images", ()) or ()
    chunks: list[str] = []
    for image_file in list(images)[:MAX_OCR_IMAGES_PER_PDF_PAGE]:
        raw = getattr(image_file, "data", None)
        if not raw:
            continue
        try:
            with Image.open(BytesIO(raw)) as img:
                text = _ocr_image(img).strip()
                if text:
                    chunks.append(text)
        except Exception:
            continue
    return "\n".join(chunks)


def extract_document_pages(data: bytes, mime_type: str) -> tuple[list[str], bool]:
    """Return extracted page text and whether the complete source was searchable."""
    if mime_type == "application/pdf":
        try:
            from pypdf import PdfReader

            reader = PdfReader(BytesIO(data), strict=True)
            ocr_available = bool(_tesseract_cmd())
            pages = []
            for page in reader.pages:
                try:
                    page_text = page.extract_text() or ""
                except Exception:
                    page_text = ""
                if ocr_available and sum(char.isalnum() for char in page_text) < MIN_PDF_PAGE_CHARS:
                    ocr_text = _ocr_pdf_page(page)
                    if ocr_text:
                        page_text = f"{page_text}\n{ocr_text}".strip() if page_text.strip() else ocr_text
                pages.append(page_text)
            # Scans and PDFs with broken font maps often produce no or very little
            # usable text. Treat those as incomplete rather than as quote failures.
            readable_counts = [sum(char.isalnum() for char in page) for page in pages]
            complete = (
                bool(pages)
                and sum(readable_counts) >= MIN_PDF_EXTRACTED_CHARS
                and all(count >= MIN_PDF_PAGE_CHARS for count in readable_counts)
            )
            return pages, complete
        except Exception:
            return [""], False

    if mime_type.startswith("image/") and _tesseract_cmd():
        try:
            with Image.open(BytesIO(data)) as img:
                text = _ocr_image(img)
            complete = sum(char.isalnum() for char in text) >= MIN_OCR_CHARS
            return [text], complete
        except Exception:
            return [""], False

    return [""], False


def verify_analysis(analysis, data: bytes, mime_type: str):
    """Attach evidence flags; checklist filtering is an explicit opt-in after evaluation."""
    from app.ai import Analysis

    pages, complete = extract_document_pages(data, mime_type)
    result = analysis.model_copy(deep=True)
    result.deadline_evidence_verified, result.deadline_evidence_page = match_quote(
        result.deadline_evidence, pages, complete=complete
    )
    if result.deadline_evidence_verified is False:
        result.deadline = None
        result.due_date_iso = None

    checked_items: list[str] = []
    checked_quotes: list[str] = []
    checked_flags: list[bool | None] = []
    checked_pages: list[int | None] = []
    for index, item in enumerate(result.checklist):
        quote = result.checklist_evidence[index] if index < len(result.checklist_evidence) else ""
        verified, page_number = match_quote(quote, pages, complete=complete)
        if verified is False and os.getenv("DROP_CHECKLIST_ON_EVIDENCE_MISMATCH", "false").lower() == "true":
            continue
        checked_items.append(item)
        checked_quotes.append(quote)
        checked_flags.append(verified)
        checked_pages.append(page_number)
    result.checklist = checked_items
    result.checklist_evidence = checked_quotes
    result.checklist_evidence_verified = checked_flags
    result.checklist_evidence_pages = checked_pages

    result.evidence_verified = []
    result.evidence_pages = []
    for quote in result.evidence:
        verified, page_number = match_quote(quote, pages, complete=complete)
        result.evidence_verified.append(verified)
        result.evidence_pages.append(page_number)
    quote_flags = [result.deadline_evidence_verified, *result.checklist_evidence_verified, *result.evidence_verified]
    result.evidence_status = "verified" if all(flag is not None for flag in quote_flags) else "unverified"
    return result
