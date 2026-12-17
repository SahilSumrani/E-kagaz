"""Evidence quote verification against extracted document text."""
from __future__ import annotations

import os
import re
import unicodedata
from io import BytesIO
from typing import Iterable

from rapidfuzz import fuzz

MIN_PDF_EXTRACTED_CHARS = 120
MIN_PDF_PAGE_CHARS = 20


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


def extract_document_pages(data: bytes, mime_type: str) -> tuple[list[str], bool]:
    """Return extracted page text and whether the complete source was searchable."""
    if mime_type == "application/pdf":
        try:
            from pypdf import PdfReader

            reader = PdfReader(BytesIO(data), strict=True)
            pages = []
            for page in reader.pages:
                try:
                    pages.append(page.extract_text() or "")
                except Exception:
                    pages.append("")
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

    # Photos are not OCRed in this lightweight, free-only build.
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
