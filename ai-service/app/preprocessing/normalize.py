"""Text normalization and attribute extraction for product titles."""

from __future__ import annotations

import re

KNOWN_BRANDS = (
    "samsung",
    "apple",
    "google",
    "oneplus",
    "xiaomi",
    "realme",
    "nothing",
    "motorola",
    "sony",
    "lg",
    "dell",
    "hp",
    "lenovo",
    "asus",
    "acer",
    "msi",
    "boat",
    "jbl",
    "nike",
    "adidas",
    "puma",
)


def normalize_text(text: str) -> str:
    lowered = text.lower().replace("&", " and ")
    lowered = re.sub(r"(\d+)\s*(gb|tb|mb)", r"\1\2", lowered)
    lowered = re.sub(r"[^a-z0-9+]+", " ", lowered)
    return re.sub(r"\s+", " ", lowered).strip()


def _capacity_tokens(text: str) -> tuple[str | None, str | None]:
    """Return (ram, storage). A capacity followed by 'ram' is memory, not storage."""
    ram: str | None = None
    storage: str | None = None
    lowered = text.lower()
    for match in re.finditer(r"(\d+)\s*(gb|tb)", lowered):
        token = f"{match.group(1)}{match.group(2)}"
        trailing = lowered[match.end() : match.end() + 8]
        if re.match(r"\s*ram\b", trailing):
            if match.group(2) == "gb":
                ram = token
            continue
        storage = token
    return ram, storage


def _model_number(text: str) -> str | None:
    match = re.search(r"\b([A-Za-z]{1,5}-[A-Za-z0-9]{2,}(?:-[A-Za-z0-9]+)*)\b", text)
    if not match:
        return None
    return match.group(1).lower()


def extract_attributes(text: str, brand_hint: str | None = None) -> dict[str, str | None]:
    normalized = normalize_text(text)
    ram, storage = _capacity_tokens(text)
    brand = None
    hint = normalize_text(brand_hint) if brand_hint else ""
    for known in KNOWN_BRANDS:
        if known in normalized or known in hint:
            brand = known
            break
    if brand is None and hint:
        brand = hint.split(" ")[0] if hint else None

    return {
        "normalized": normalized,
        "brand": brand,
        "ram": ram,
        "storage": storage,
        "model": _model_number(text),
    }
