"""Inference for locally trained review text classifiers."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Any

import joblib

MODEL_PATH = Path(__file__).resolve().parents[2] / "artifacts" / "review_classifiers.joblib"
DECISION_THRESHOLD = 0.65
MISMATCH_MIN_CONFIDENCE = 0.75
MISMATCH_MAX_RATING_CONFIDENCE = 0.2


@lru_cache(maxsize=1)
def _load_bundle() -> dict[str, Any]:
    if not MODEL_PATH.is_file():
        raise FileNotFoundError(
            f"Review classifier artifact is missing at {MODEL_PATH}. "
            "Run ai-service/train_review_models.py to train it."
        )
    bundle = joblib.load(MODEL_PATH)
    if not isinstance(bundle, dict) or not {"metadata", "models"}.issubset(bundle):
        raise ValueError("Review classifier artifact has an invalid format")
    required_models = {"synthetic_review", "sentiment", "sarcasm"}
    if not required_models.issubset(bundle["models"]):
        raise ValueError("Review classifier artifact is missing one or more trained models")
    return bundle


def _class_probabilities(model: Any, texts: list[str]) -> list[dict[str, float]]:
    if not texts:
        return []
    probabilities = model.predict_proba(texts)
    classes = [str(label) for label in model.classes_]
    return [
        {label: float(probability) for label, probability in zip(classes, row)}
        for row in probabilities
    ]


def _tfidf_feature_preview(model: Any, text: str) -> dict[str, Any]:
    vectorizer = model.named_steps["tfidf"]
    vector = vectorizer.transform([text]).tocsr()
    feature_names = vectorizer.get_feature_names_out()
    ranked_features = sorted(
        zip(vector.indices, vector.data),
        key=lambda item: item[1],
        reverse=True,
    )[:6]
    return {
        "featureCount": int(vector.nnz),
        "topFeatures": [
            {"term": str(feature_names[index]), "weight": round(float(weight), 4)}
            for index, weight in ranked_features
        ],
    }


def _rating_sentiment(rating: float | None) -> str | None:
    if rating is None or not 1 <= rating <= 5:
        return None
    if rating <= 2:
        return "negative"
    if rating == 3:
        return "neutral"
    return "positive"


def analyze_reviews(
    reviews: list[dict[str, Any]], *, include_feature_preview: bool = False
) -> list[dict[str, Any]]:
    texts = [str(review.get("text", "")).strip() for review in reviews]
    if not texts or any(not text for text in texts):
        raise ValueError("Each review must contain non-empty text")

    models = _load_bundle()["models"]
    synthetic_probabilities = _class_probabilities(models["synthetic_review"], texts)
    sentiment_probabilities = _class_probabilities(models["sentiment"], texts)
    sarcasm_probabilities = _class_probabilities(models["sarcasm"], texts)

    analyses = []
    for index, review in enumerate(reviews):
        synthetic = synthetic_probabilities[index]
        sentiment = sentiment_probabilities[index]
        sarcasm = sarcasm_probabilities[index]
        predicted_sentiment = max(sentiment, key=sentiment.get)
        rating_sentiment = _rating_sentiment(review.get("rating"))
        synthetic_score = synthetic.get("computer_generated", 0.0)
        sarcasm_score = sarcasm.get("sarcastic", 0.0)
        rating_mismatch = (
            predicted_sentiment != rating_sentiment
            and sentiment[predicted_sentiment] >= MISMATCH_MIN_CONFIDENCE
            and sentiment[rating_sentiment] <= MISMATCH_MAX_RATING_CONFIDENCE
            if rating_sentiment is not None
            else None
        )
        analysis = {
            "sentiment": predicted_sentiment,
            "sentimentConfidence": round(sentiment[predicted_sentiment], 4),
            "syntheticReviewProbability": round(synthetic_score, 4),
            "syntheticReviewLike": synthetic_score >= DECISION_THRESHOLD,
            "sarcasmProbability": round(sarcasm_score, 4),
            "sarcasmLikely": sarcasm_score >= DECISION_THRESHOLD,
            "ratingSentimentMismatch": rating_mismatch,
        }
        if include_feature_preview:
            analysis["tfidfFeaturePreview"] = _tfidf_feature_preview(
                models["sentiment"], texts[index]
            )
        analyses.append(analysis)
    return analyses


def model_metadata() -> dict[str, Any]:
    return _load_bundle()["metadata"]
