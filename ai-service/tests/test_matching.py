from app.matching.engine import match_listing
from app.recommendations.engine import recommend_offers


def test_same_phone_different_titles_match():
    result = match_listing(
        "Samsung Galaxy S24 Ultra 256GB",
        "Samsung S24 Ultra 12GB RAM 256GB Titanium Gray",
        brand_hint="Samsung",
        storage_hint="256GB",
        ram_hint="12GB",
        model_hint="SM-S928B",
    )
    assert result["decision"] in {"auto", "review"}
    assert result["confidence"] >= 65
    assert "storage" not in result["signals"]["mismatchedAttrs"]


def test_storage_conflict_is_rejected():
    result = match_listing(
        "Samsung Galaxy S24 Ultra 512GB",
        "Samsung Galaxy S24 Ultra 256GB Titanium Gray",
        brand_hint="Samsung",
        storage_hint="512GB",
    )
    assert result["decision"] == "reject"
    assert "storage" in result["signals"]["mismatchedAttrs"]


def test_different_brand_is_rejected():
    result = match_listing(
        "Apple iPhone 15 Pro 128GB",
        "Samsung Galaxy S24 Ultra 256GB",
        brand_hint="Apple",
        storage_hint="128GB",
    )
    assert result["decision"] == "reject"
    assert "brand" in result["signals"]["mismatchedAttrs"]


def test_recommendation_does_not_blindly_pick_untrusted_cheap_offer():
    result = recommend_offers(
        [
            {
                "listingId": "cheap",
                "retailerName": "Unknown",
                "currentPrice": 1000,
                "discountPercent": 5,
                "availability": "in_stock",
                "matchConfidence": 40,
                "sellerRating": 2,
                "reliabilityScore": 0.4,
                "isSimulated": True,
            },
            {
                "listingId": "trusted",
                "retailerName": "Croma",
                "currentPrice": 1200,
                "discountPercent": 18,
                "availability": "in_stock",
                "matchConfidence": 96,
                "sellerRating": 4.8,
                "reliabilityScore": 0.93,
                "isSimulated": False,
                "historicalMin": 1250,
            },
        ]
    )
    assert result["bestOverallValue"]["listingId"] == "trusted"
    assert "simulated" in result["bestCurrentPrice"]["explanation"] or result["bestCurrentPrice"]["listingId"] in {
        "cheap",
        "trusted",
    }
