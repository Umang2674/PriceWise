from app.reviews.engine import compare_products
from fastapi.testclient import TestClient
from app.main import app


def test_review_comparison_ranks_reviews_and_price_and_flags_simulated_data():
    result = compare_products(
        [
            {
                "productId": "a",
                "name": "Product A",
                "currentPrice": 100,
                "priceIsSimulated": False,
                "reviews": [
                    {"text": "Great battery and fast performance", "rating": 5},
                    {"text": "Excellent camera", "rating": 5},
                ],
            },
            {
                "productId": "b",
                "name": "Product B",
                "currentPrice": 80,
                "priceIsSimulated": True,
                "reviews": [{"text": "Poor battery life", "rating": 1}],
            },
        ]
    )

    assert result["bestProductId"] == "a"
    assert result["products"][0]["reviewScore"] > result["products"][1]["reviewScore"]
    assert result["products"][1]["priceIsSimulated"] is True
    assert result["products"][0]["aspects"][0]["aspect"] in {"battery", "camera"}
    assert result["sentimentModel"] == "star-rating-fallback"


def test_review_comparison_leaves_products_without_reviews_unranked():
    result = compare_products(
        [
            {
                "productId": "empty",
                "name": "No reviews",
                "currentPrice": 100,
                "reviews": [],
            }
        ]
    )

    assert result["bestProductId"] is None
    assert result["products"][0]["overallScore"] is None
    assert result["products"][0]["reviewCount"] == 0


def test_simulated_price_cannot_win_on_price_when_live_prices_exist():
    result = compare_products(
        [
            {
                "productId": "live",
                "name": "Live price",
                "currentPrice": 100,
                "priceIsSimulated": False,
                "reviews": [{"text": "Great quality", "rating": 4}],
            },
            {
                "productId": "demo",
                "name": "Demo price",
                "currentPrice": 1,
                "priceIsSimulated": True,
                "reviews": [{"text": "Great quality", "rating": 4}],
            },
        ]
    )

    demo = next(item for item in result["products"] if item["productId"] == "demo")
    assert demo["priceScore"] is None
    assert result["bestProductId"] == "live"


def test_aggregate_ratings_are_deduplicated_by_source_and_ranked_without_fabricated_text():
    result = compare_products(
        [
            {
                "productId": "rated",
                "name": "Rated product",
                "currentPrice": 100,
                "ratings": [
                    {"rating": 4.6, "count": 1200, "source": "Google Shopping"},
                    {"rating": 4.6, "count": 900, "source": "Google Shopping"},
                    {"rating": 4.2, "count": 140, "source": "RapidAPI"},
                ],
                "reviews": [],
            }
        ]
    )

    product = result["products"][0]
    assert product["averageRating"] == 4.6
    assert product["reviewCount"] == 1200
    assert product["sampleReviewCount"] == 0
    assert product["ratingSource"] == "Google Shopping"
    assert len(product["ratingSources"]) == 2
    assert product["sentiment"] == {"positive": 0, "neutral": 0, "negative": 0}
    assert product["overallScore"] is not None


def test_sentiment_model_trains_only_with_enough_balanced_labeled_reviews():
    reviews = []
    for index in range(10):
        reviews.extend(
            [
                {"text": f"excellent durable product great value {index}", "rating": 5},
                {"text": f"terrible broken product poor quality {index}", "rating": 1},
                {"text": f"average ordinary product okay {index}", "rating": 3},
            ]
        )

    result = compare_products(
        [
            {
                "productId": "trained",
                "name": "Training example",
                "currentPrice": 100,
                "reviews": reviews,
            }
        ]
    )

    assert result["modelTrained"] is True
    assert result["sentimentModel"] == "tfidf-logistic-regression-cv"


def test_review_comparison_endpoint_returns_ranked_result():
    response = TestClient(app).post(
        "/review-comparison",
        json={
            "products": [
                {
                    "productId": "phone-a",
                    "name": "Phone A",
                    "currentPrice": 500,
                    "ratings": [
                        {"rating": 4.7, "count": 850, "source": "Google Shopping"}
                    ],
                    "reviews": [{"text": "Great battery", "rating": 5}],
                },
                {
                    "productId": "phone-b",
                    "name": "Phone B",
                    "currentPrice": 600,
                    "reviews": [{"text": "Poor battery", "rating": 1}],
                },
            ]
        },
    )

    assert response.status_code == 200
    assert response.json()["data"]["bestProductId"] == "phone-a"
    assert response.json()["data"]["products"][0]["reviewCount"] == 850


def test_review_comparison_exposes_up_to_twenty_safe_sample_predictions():
    reviews = [
        {"text": f"Battery review sample {index}", "rating": index % 5 + 1}
        for index in range(25)
    ]
    result = compare_products(
        [
            {
                "productId": "phone",
                "name": "Phone",
                "currentPrice": 500,
                "reviews": reviews,
            }
        ]
    )

    product = result["products"][0]
    assert product["reviewAnalysis"]["analyzedCount"] == 25
    assert len(product["sampleAnalyses"]) == 20
    assert "Battery review sample" not in str(product["sampleAnalyses"])
