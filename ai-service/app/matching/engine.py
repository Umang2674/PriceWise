"""Hybrid product matcher: attributes + TF-IDF + embeddings."""

from __future__ import annotations

import os
from functools import lru_cache

import numpy as np
from sklearn.feature_extraction.text import HashingVectorizer, TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.preprocessing.normalize import extract_attributes

_embedding_backend: str | None = None
_embedding_model = None


def _threshold(name: str, default_percent: float) -> float:
    raw = os.getenv(name)
    if raw is None or raw.strip() == "":
        return default_percent
    value = float(raw)
    return value * 100 if value <= 1 else value


def auto_threshold() -> float:
    return _threshold("MATCH_AUTO_APPROVE_THRESHOLD", 88)


def review_threshold() -> float:
    return _threshold("MATCH_REVIEW_THRESHOLD", 65)


def _tfidf_similarity(left: str, right: str) -> float:
    if not left or not right:
        return 0.0
    vectorizer = TfidfVectorizer(ngram_range=(1, 2), token_pattern=r"[a-z0-9+]+")
    try:
        matrix = vectorizer.fit_transform([left, right])
    except ValueError:
        return 0.0
    return float(cosine_similarity(matrix[0], matrix[1])[0, 0])


def _load_encoder():
    global _embedding_backend, _embedding_model
    if _embedding_backend is not None:
        return _embedding_model, _embedding_backend

    model_name = os.getenv("EMBEDDING_MODEL_NAME", "sentence-transformers/all-MiniLM-L6-v2")
    try:
        from sentence_transformers import SentenceTransformer

        _embedding_model = SentenceTransformer(model_name)
        _embedding_backend = "sentence-transformers"
    except Exception:
        _embedding_model = HashingVectorizer(
            n_features=256,
            alternate_sign=False,
            norm="l2",
            ngram_range=(3, 5),
            analyzer="char_wb",
        )
        _embedding_backend = "hashing_fallback"
    return _embedding_model, _embedding_backend


def embedding_similarity(left: str, right: str) -> tuple[float, str]:
    model, backend = _load_encoder()
    if backend == "sentence-transformers":
        vectors = model.encode([left or " ", right or " "], normalize_embeddings=True)
        score = float(np.dot(vectors[0], vectors[1]))
        return max(0.0, min(1.0, score)), backend

    matrix = model.transform([left or " ", right or " "])
    score = float(cosine_similarity(matrix[0], matrix[1])[0, 0])
    return max(0.0, min(1.0, score)), backend


def _attribute_score(
    canonical: dict[str, str | None],
    listing: dict[str, str | None],
) -> tuple[float, list[str], list[str], bool]:
    matched: list[str] = []
    mismatched: list[str] = []
    hard_conflict = False
    score = 0.0
    weight = 0.0

    comparisons = (
        ("brand", 0.35),
        ("storage", 0.35),
        ("ram", 0.2),
        ("model", 0.1),
    )
    for field, field_weight in comparisons:
        left = canonical.get(field)
        right = listing.get(field)
        if not left or not right:
            continue
        weight += field_weight
        if left == right:
            score += field_weight
            matched.append(field)
        else:
            mismatched.append(field)
            if field in {"brand", "storage", "ram"}:
                hard_conflict = True

    if weight == 0:
        return 0.45, matched, mismatched, False
    return score / weight, matched, mismatched, hard_conflict


def match_listing(
    canonical_text: str,
    listing_text: str,
    *,
    brand_hint: str | None = None,
    ram_hint: str | None = None,
    storage_hint: str | None = None,
    model_hint: str | None = None,
) -> dict:
    canonical_attrs = extract_attributes(canonical_text, brand_hint)
    if ram_hint:
        canonical_attrs["ram"] = ram_hint.lower().replace(" ", "")
    if storage_hint:
        canonical_attrs["storage"] = storage_hint.lower().replace(" ", "")
    if model_hint:
        canonical_attrs["model"] = model_hint.lower()

    listing_attrs = extract_attributes(listing_text)
    attribute_score, matched, mismatched, hard_conflict = _attribute_score(
        canonical_attrs, listing_attrs
    )
    lexical = _tfidf_similarity(
        str(canonical_attrs["normalized"]), str(listing_attrs["normalized"])
    )
    semantic, backend = embedding_similarity(
        str(canonical_attrs["normalized"]), str(listing_attrs["normalized"])
    )

    if hard_conflict:
        confidence = min(24.0, round((lexical * 0.4 + semantic * 0.2) * 100, 2))
        decision = "reject"
    else:
        blended = 0.45 * attribute_score + 0.25 * lexical + 0.30 * semantic
        confidence = round(max(0.0, min(1.0, blended)) * 100, 2)
        if confidence >= auto_threshold():
            decision = "auto"
        elif confidence >= review_threshold():
            decision = "review"
        else:
            decision = "reject"

    return {
        "confidence": confidence,
        "decision": decision,
        "embeddingBackend": backend,
        "signals": {
            "tfidfScore": round(lexical, 4),
            "embeddingScore": round(semantic, 4),
            "attributeScore": round(attribute_score, 4),
            "matchedAttrs": matched,
            "mismatchedAttrs": mismatched,
        },
    }


def match_listings(variant: dict, listings: list[dict]) -> list[dict]:
    canonical = " ".join(
        part
        for part in [
            variant.get("brand") or "",
            variant.get("name") or "",
            variant.get("skuName") or "",
            variant.get("modelNumber") or "",
        ]
        if part
    )
    results = []
    for listing in listings:
        scored = match_listing(
            canonical,
            listing.get("title") or "",
            brand_hint=variant.get("brand"),
            ram_hint=(variant.get("attributes") or {}).get("ram"),
            storage_hint=(variant.get("attributes") or {}).get("storage"),
            model_hint=variant.get("modelNumber"),
        )
        results.append({"listingId": listing.get("id"), **scored})
    return results


@lru_cache(maxsize=1)
def embedding_backend_name() -> str:
    _, backend = _load_encoder()
    return backend
