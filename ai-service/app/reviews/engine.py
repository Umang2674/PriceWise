"""Review sentiment and price comparison from a small, user-provided sample."""

from __future__ import annotations

from collections import Counter

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import StratifiedKFold, cross_val_predict
from sklearn.pipeline import make_pipeline

from app.reviews.classifiers import analyze_reviews

MODEL_MIN_REVIEWS = 30
ASPECTS = {
    "battery": ("battery", "charge", "charging", "backup"),
    "camera": ("camera", "photo", "picture", "video"),
    "display": ("display", "screen", "brightness"),
    "performance": ("performance", "speed", "slow", "lag", "processor"),
    "build quality": ("build", "quality", "durable", "plastic", "design"),
    "value for money": ("price", "value", "worth", "expensive", "cheap"),
    "delivery": ("delivery", "shipping", "packaging"),
}


def _rating_label(rating: float) -> str:
    if rating <= 2:
        return "negative"
    if rating >= 4:
        return "positive"
    return "neutral"


def _predict_sentiment(reviews: list[dict]) -> tuple[list[str], str]:
    labels = [_rating_label(float(review["rating"])) for review in reviews]
    counts = Counter(labels)
    if len(reviews) < MODEL_MIN_REVIEWS or min(counts.values(), default=0) < 3:
        return labels, "star-rating-fallback"

    texts = [str(review["text"]) for review in reviews]
    model = make_pipeline(
        TfidfVectorizer(ngram_range=(1, 2), max_features=10000, sublinear_tf=True),
        LogisticRegression(class_weight="balanced", max_iter=500, random_state=42),
    )
    folds = StratifiedKFold(n_splits=3, shuffle=True, random_state=42)
    try:
        predictions = cross_val_predict(model, texts, labels, cv=folds, method="predict")
    except ValueError:
        return labels, "star-rating-fallback"
    return [str(label) for label in predictions], "tfidf-logistic-regression-cv"


def _aspects(reviews: list[dict], sentiments: list[str]) -> list[dict]:
    totals: dict[str, Counter] = {}
    for review, sentiment in zip(reviews, sentiments):
        text = str(review["text"]).lower()
        for aspect, terms in ASPECTS.items():
            if any(term in text for term in terms):
                counts = totals.setdefault(aspect, Counter())
                counts[sentiment] += 1

    return [
        {
            "aspect": aspect,
            "mentions": sum(counts.values()),
            "positive": counts["positive"],
            "neutral": counts["neutral"],
            "negative": counts["negative"],
        }
        for aspect, counts in sorted(
            totals.items(), key=lambda item: (-sum(item[1].values()), item[0])
        )
    ]


def _rating_aggregates(product: dict) -> list[dict]:
    by_source: dict[str, dict] = {}
    for aggregate in product.get("ratings", []):
        try:
            rating = float(aggregate["rating"])
            count = int(aggregate["count"])
            source = str(aggregate["source"]).strip()
        except (KeyError, TypeError, ValueError):
            continue
        if not source or not 1 <= rating <= 5 or count < 1:
            continue
        previous = by_source.get(source)
        if previous is None or count > previous["count"]:
            by_source[source] = {"rating": rating, "count": count, "source": source}
    return sorted(by_source.values(), key=lambda item: (-item["count"], item["source"]))


def compare_products(products: list[dict]) -> dict:
    all_reviews = [
        review
        for product in products
        for review in product.get("reviews", [])
        if str(review.get("text", "")).strip()
        and 1 <= float(review.get("rating", 0)) <= 5
    ]
    all_sentiments, model_name = _predict_sentiment(all_reviews)
    review_analyses = analyze_reviews(all_reviews) if all_reviews else []

    sentiment_by_product: list[list[str]] = [[] for _ in products]
    offset = 0
    for index, product in enumerate(products):
        count = len(
            [
                review
                for review in product.get("reviews", [])
                if str(review.get("text", "")).strip()
                and 1 <= float(review.get("rating", 0)) <= 5
            ]
        )
        sentiment_by_product[index] = all_sentiments[offset : offset + count]
        offset += count

    live_prices = [
        float(product["currentPrice"])
        for product in products
        if product.get("currentPrice") is not None
        and float(product["currentPrice"]) > 0
        and not product.get("priceIsSimulated", False)
    ]
    prices = [
        float(product["currentPrice"])
        for product in products
        if product.get("currentPrice") is not None and float(product["currentPrice"]) > 0
    ]
    price_reference = live_prices or prices
    low, high = (
        (min(price_reference), max(price_reference)) if price_reference else (None, None)
    )

    results = []
    analysis_offset = 0
    for product, sentiments in zip(products, sentiment_by_product):
        reviews = [
            review
            for review in product.get("reviews", [])
            if str(review.get("text", "")).strip()
            and 1 <= float(review.get("rating", 0)) <= 5
        ]
        product_analyses = review_analyses[
            analysis_offset : analysis_offset + len(reviews)
        ]
        analysis_offset += len(reviews)
        sentiment_counts = Counter(sentiments)
        rating_sources = _rating_aggregates(product)
        primary_rating = rating_sources[0] if rating_sources else None
        average_rating = (
            float(primary_rating["rating"])
            if primary_rating
            else (
                sum(float(review["rating"]) for review in reviews) / len(reviews)
                if reviews
                else None
            )
        )
        review_count = (
            int(primary_rating["count"]) if primary_rating else len(reviews)
        )
        review_score = None
        if average_rating is not None:
            positive_share = (
                sentiment_counts["positive"] + 0.5 * sentiment_counts["neutral"]
            ) / len(reviews) if reviews else None
            review_score = (
                round(
                    (0.7 * (average_rating / 5) + 0.3 * positive_share) * 100,
                    1,
                )
                if positive_share is not None
                else round(average_rating / 5 * 100, 1)
            )

        price = product.get("currentPrice")
        price_is_simulated = bool(product.get("priceIsSimulated", False))
        price_score = None
        if (
            price is not None
            and low is not None
            and high is not None
            and (not price_is_simulated or not live_prices)
        ):
            price_score = (
                100.0
                if high == low
                else round(max(0.0, min(100.0, (high - float(price)) / (high - low) * 100)), 1)
            )

        overall_score = None
        if review_score is not None:
            if price_score is None:
                overall_score = review_score
            else:
                overall_score = round(0.7 * review_score + 0.3 * price_score, 1)
            if price_is_simulated:
                overall_score = round(overall_score * 0.85, 1)

        results.append(
            {
                "productId": product["productId"],
                "name": product["name"],
                "variantName": product.get("variantName"),
                "currentPrice": price,
                "priceIsSimulated": price_is_simulated,
                "reviewCount": review_count,
                "sampleReviewCount": len(reviews),
                "averageRating": round(average_rating, 2)
                if average_rating is not None
                else None,
                "ratingSource": primary_rating["source"] if primary_rating else None,
                "ratingSources": rating_sources,
                "sentiment": {
                    "positive": sentiment_counts["positive"],
                    "neutral": sentiment_counts["neutral"],
                    "negative": sentiment_counts["negative"],
                },
                "reviewAnalysis": {
                    "analyzedCount": len(product_analyses),
                    "syntheticReviewLikeCount": sum(
                        analysis["syntheticReviewLike"] for analysis in product_analyses
                    ),
                    "sarcasmLikelyCount": sum(
                        analysis["sarcasmLikely"] for analysis in product_analyses
                    ),
                    "ratingSentimentMismatchCount": sum(
                        analysis["ratingSentimentMismatch"] is True
                        for analysis in product_analyses
                    ),
                },
                "sampleAnalyses": [
                    {
                        "sampleNumber": index + 1,
                        "rating": float(review["rating"]),
                        **analysis,
                    }
                    for index, (review, analysis) in enumerate(
                        zip(reviews[:20], product_analyses[:20])
                    )
                ],
                "reviewScore": review_score,
                "priceScore": price_score,
                "overallScore": overall_score,
                "aspects": _aspects(reviews, sentiments),
            }
        )

    ranked = sorted(
        (result for result in results if result["overallScore"] is not None),
        key=lambda result: (
            -float(result["overallScore"]),
            -int(result["reviewCount"]),
            float(result["currentPrice"]) if result["currentPrice"] is not None else np.inf,
        ),
    )
    return {
        "products": ranked + [result for result in results if result["overallScore"] is None],
        "bestProductId": ranked[0]["productId"] if ranked else None,
        "sentimentModel": model_name,
        "modelTrained": model_name == "tfidf-logistic-regression-cv",
        "reviewAnalysisNotice": (
            "Text classifiers estimate patterns seen in their training datasets. "
            "They cannot establish whether a review is truthful or fraudulent."
        ),
        "explanation": (
            "Product rating scores use the largest available source aggregate without adding "
            "duplicate provider counts. Imported review text contributes sentiment and aspect "
            "analysis only when available. Overall scores blend rating quality (70%) and relative "
            "price (30%); live prices take precedence over simulated prices, which receive a "
            "penalty when no live price exists."
        ),
    }
