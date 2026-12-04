from fastapi.testclient import TestClient

from app.main import app
from app.reviews.classifiers import analyze_reviews, model_metadata
from app.reviews.engine import compare_products


def test_review_models_are_locally_trained_and_return_bounded_scores():
    metadata = model_metadata()
    result = analyze_reviews(
        [{"text": "The package arrived quickly and the product works well.", "rating": 5}]
    )[0]

    assert metadata["pretrainedWeightsUsed"] is False
    assert result["sentiment"] in {"negative", "neutral", "positive"}
    assert 0 <= result["syntheticReviewProbability"] <= 1
    assert 0 <= result["sarcasmProbability"] <= 1
    assert result["ratingSentimentMismatch"] in {True, False}

    demo_result = TestClient(app).post(
        "/review-analysis",
        json={"text": "The battery lasts all day and the screen is bright.", "rating": 5},
    )
    feature_preview = demo_result.json()["data"]["tfidfFeaturePreview"]
    assert feature_preview["featureCount"] > 0
    assert feature_preview["topFeatures"]


def test_review_analysis_endpoint_does_not_claim_to_verify_truth():
    response = TestClient(app).post(
        "/review-analysis",
        json={"text": "This product is absolutely perfect, said nobody ever.", "rating": 1},
    )

    assert response.status_code == 200
    data = response.json()["data"]
    assert data["modelVersion"] == "pricewise-review-classifiers-v1"
    assert "notice" in data
    assert "isTrue" not in data


def test_review_analysis_rejects_blank_text():
    response = TestClient(app).post("/review-analysis", json={"text": "   "})

    assert response.status_code == 422


def test_comparison_returns_only_aggregate_review_signals():
    review_text = "The headphones stopped working after one day."
    result = compare_products(
        [
            {
                "productId": "headphones",
                "name": "Headphones",
                "currentPrice": 100,
                "reviews": [{"text": review_text, "rating": 1}],
            }
        ]
    )

    product = result["products"][0]
    assert product["reviewAnalysis"]["analyzedCount"] == 1
    assert "syntheticReviewLikeCount" in product["reviewAnalysis"]
    assert product["sampleAnalyses"][0]["sampleNumber"] == 1
    assert product["sampleAnalyses"][0]["sentiment"] in {"negative", "neutral", "positive"}
    assert review_text not in str(result)
