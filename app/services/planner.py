"""Date parsing and urgency rules independent of model-generated urgency."""
from __future__ import annotations

import re
from datetime import date, datetime
from zoneinfo import ZoneInfo

from app.ai import Analysis

MONTHS = {
    "january": 1, "jan": 1, "जनवरी": 1,
    "february": 2, "feb": 2, "फरवरी": 2,
    "march": 3, "mar": 3, "मार्च": 3,
    "april": 4, "apr": 4, "अप्रैल": 4,
    "may": 5, "मई": 5,
    "june": 6, "jun": 6, "जून": 6,
    "july": 7, "jul": 7, "जुलाई": 7,
    "august": 8, "aug": 8, "अगस्त": 8,
    "september": 9, "sep": 9, "sept": 9, "सितंबर": 9, "सितम्बर": 9,
    "october": 10, "oct": 10, "अक्टूबर": 10,
    "november": 11, "nov": 11, "नवंबर": 11, "नवम्बर": 11,
    "december": 12, "dec": 12, "दिसंबर": 12, "दिसम्बर": 12,
}
MONTH_PATTERN = "|".join(sorted((re.escape(name) for name in MONTHS), key=len, reverse=True))


def parse_due_date(value: str | None) -> tuple[date | None, str | None]:
    if not value or not value.strip():
        return None, "No unambiguous due date was found."
    text = value.strip()
    candidates: list[date] = []
    numeric = re.findall(r"(?<!\d)(\d{1,2})\s*([/-])\s*(\d{1,2})\s*\2\s*(\d{4})(?!\d)", text)
    for day, _, month, year in numeric:
        try:
            candidates.append(date(int(year), int(month), int(day)))
        except ValueError:
            return None, "The stated due date is not a valid calendar date."

    iso_dates = re.findall(r"(?<!\d)(\d{4})-(\d{2})-(\d{2})(?!\d)", text)
    for year, month, day in iso_dates:
        try:
            candidates.append(date(int(year), int(month), int(day)))
        except ValueError:
            return None, "The stated due date is not a valid calendar date."

    month_dates = re.findall(rf"(?iu)(?<!\d)(\d{{1,2}})(?:st|nd|rd|th)?\s+({MONTH_PATTERN})\.?\s+(\d{{4}})(?!\d)", text)
    month_dates += re.findall(rf"(?iu)(?<!\d)({MONTH_PATTERN})\s+(\d{{1,2}}),?\s+(\d{{4}})(?!\d)", text)
    for match in month_dates:
        first, second, year = match
        if first.isdigit():
            day, month_name = int(first), second
        else:
            month_name, day = first, int(second)
        month = MONTHS.get(month_name.casefold(), MONTHS.get(month_name))
        try:
            candidates.append(date(int(year), month, day))
        except (ValueError, TypeError):
            return None, "The stated due date is not a valid calendar date."

    unique_dates = list(dict.fromkeys(candidates))
    if len(unique_dates) == 1:
        return unique_dates[0], None
    if len(unique_dates) > 1:
        return None, "More than one date was found; the due date is ambiguous."
    return None, "The due date could not be parsed unambiguously."


def plan_analysis(analysis: Analysis, *, today: date | None = None) -> Analysis:
    result = analysis.model_copy(deep=True)
    due_date, warning = parse_due_date(result.deadline)
    if due_date is None and result.due_date_iso:
        parsed_iso, iso_warning = parse_due_date(result.due_date_iso)
        if parsed_iso:
            due_date, warning = parsed_iso, None
        else:
            warning = iso_warning or warning
    result.due_date_iso = due_date.isoformat() if due_date else None
    result.planning_warning = warning
    result.days_left = None
    if due_date is None:
        result.urgency = "UNKNOWN"
        return result

    current_date = today or datetime.now(ZoneInfo("Asia/Kolkata")).date()
    days_left = (due_date - current_date).days
    result.days_left = days_left
    if days_left < -365:
        result.planning_warning = "This looks like an old notice."
    if days_left < 0:
        result.urgency = "OVERDUE"
    elif days_left <= 3:
        result.urgency = "URGENT"
    elif days_left <= 14:
        result.urgency = "ACT_SOON"
    else:
        result.urgency = "IGNORE"
    return result
