"""Deterministic masking of common Indian identifiers before data leaves the server."""
import re


def _digits(value: str) -> str:
    return re.sub(r"\D", "", value)


def _luhn(value: str) -> bool:
    digits = _digits(value)
    if not 13 <= len(digits) <= 19 or len(set(digits)) == 1:
        return False
    total = 0
    parity = len(digits) % 2
    for index, char in enumerate(digits):
        number = int(char)
        if index % 2 == parity:
            number *= 2
            if number > 9:
                number -= 9
        total += number
    return total % 10 == 0


def _verhoeff(value: str) -> bool:
    digits = _digits(value)
    if len(digits) != 12 or len(set(digits)) == 1:
        return False
    multiplication = (
        (0,1,2,3,4,5,6,7,8,9), (1,2,3,4,0,6,7,8,9,5),
        (2,3,4,0,1,7,8,9,5,6), (3,4,0,1,2,8,9,5,6,7),
        (4,0,1,2,3,9,5,6,7,8), (5,9,8,7,6,0,4,3,2,1),
        (6,5,9,8,7,1,0,4,3,2), (7,6,5,9,8,2,1,0,4,3),
        (8,7,6,5,9,3,2,1,0,4), (9,8,7,6,5,4,3,2,1,0),
    )
    permutation = (
        (0,1,2,3,4,5,6,7,8,9), (1,5,7,6,2,8,3,0,9,4),
        (5,8,0,3,7,9,6,1,4,2), (8,9,1,6,0,4,3,5,2,7),
        (9,4,5,3,1,2,6,8,7,0), (4,2,8,6,5,7,3,9,0,1),
        (2,7,9,3,8,0,6,4,1,5), (7,0,4,6,9,1,3,2,5,8),
    )
    checksum = 0
    for index, digit in enumerate(reversed(digits)):
        checksum = multiplication[checksum][permutation[index % 8][int(digit)]]
    return checksum == 0


def scrub_pii(text: str) -> str:
    # Require a valid checksum and mask only the middle digits to reduce false positives.
    def mask_card(match: re.Match[str]) -> str:
        value = match.group(0)
        return f"{value[:4]}{'*' * max(0, len(value) - 8)}{value[-4:]}" if _luhn(value) else value

    def mask_aadhaar(match: re.Match[str]) -> str:
        value = match.group(0)
        context = text[max(0, match.start() - 32):match.start()]
        labeled = re.search(r"(?i)(aadhaar|aadhar|uid|आधार)\s*(?:no\.?|number|संख्या)?\s*[:#-]?\s*$", context)
        return f"{value[:4]}{'*' * (len(value) - 8)}{value[-4:]}" if _verhoeff(value) or labeled else value

    text = re.sub(r"(?<!\d)(?:\d[ -]?){12,18}\d(?!\d)", mask_card, text)
    text = re.sub(r"(?<!\d)(?:\d[ -]?){11}\d(?!\d)", mask_aadhaar, text)
    text = re.sub(r"(?i)\b([A-Z]{2})[A-Z]{3}\d{4}([A-Z])\b", r"\1***\2", text)
    phone_label = r"(?i)(?:mobile|phone|contact|मोबाइल|फोन|संपर्क)\s*(?:no\.?|number|संख्या)?\s*[:#-]?\s*"
    text = re.sub(phone_label + r"(?:\+91[ -]?)?(\d{2})\d{6}(\d{2})\b", r"\1******\2", text)
    text = re.sub(r"(?i)\b[A-Z]{4}0[A-Z0-9]{6}\b", lambda m: m.group(0)[:4] + "0******", text)
    return text
