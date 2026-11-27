"""Rule-based purchasing recommendations with explicit explanations.

The cheapest listing is not treated as the best deal. Score blends price,
discount, match confidence, seller rating, retailer reliability, and whether
the price is simulated demonstration data.
"""

from __future__ import annotations


def _buyable(offer: dict) -> bool:
    price = offer.get("currentPrice")
    availability = offer.get("availability")
    return (
        isinstance(price, (int, float))
        and price > 0
        and availability in {"in_stock", "limited"}
        and offer.get("matchStatus") != "rejected"
    )


def _normalize_inverse(value: float, low: float, high: float) -> float:
    if high <= low:
        return 1.0
    return max(0.0, min(1.0, (high - value) / (high - low)))


def recommend_offers(offers: list[dict]) -> dict:
    buyable = [offer for offer in offers if _buyable(offer)]
    if not buyable:
        return {
            "bestCurrentPrice": None,
            "bestOverallValue": None,
            "bestSpecificationValue": None,
            "bestHistoricalDeal": None,
            "explanations": [
                "No in-stock listing with a verified price is available, so no purchase recommendation is made."
            ],
        }

    prices = [float(offer["currentPrice"]) for offer in buyable]
    low, high = min(prices), max(prices)

    def score(offer: dict) -> tuple[float, list[str]]:
        price = float(offer["currentPrice"])
        price_score = _normalize_inverse(price, low, high)
        discount = float(offer.get("discountPercent") or 0) / 100
        confidence = float(offer.get("matchConfidence") or 0) / 100
        seller = float(offer.get("sellerRating") or 3) / 5
        reliability = float(offer.get("reliabilityScore") or 0.8)
        history_score = 0.5
        if offer.get("historicalMin") is not None and price <= float(offer["historicalMin"]):
            history_score = 1.0
        elif offer.get("historicalAvg"):
            avg = float(offer["historicalAvg"])
            history_score = 1.0 if price <= avg else max(0.0, 1 - ((price - avg) / avg))

        reasons = [
            f"Price position among current offers: {round(price_score * 100)}/100.",
            f"Listed discount: {round(discount * 100)}%.",
            f"Product-match confidence: {round(confidence * 100)}%.",
            f"Seller rating contribution: {round(seller * 100)}/100.",
            f"Retailer reliability: {round(reliability * 100)}/100.",
        ]
        blended = (
            0.28 * price_score
            + 0.16 * discount
            + 0.14 * history_score
            + 0.20 * confidence
            + 0.12 * seller
            + 0.10 * reliability
        )
        if offer.get("isSimulated"):
            blended *= 0.85
            reasons.append(
                "Score reduced because this price is simulated demonstration data, not a live retailer observation."
            )
        if confidence < 0.75:
            blended *= 0.9
            reasons.append("Score reduced because the product match is not high-confidence.")
        return round(blended, 4), reasons

    ranked = []
    for offer in buyable:
        value, reasons = score(offer)
        ranked.append({**offer, "valueScore": value, "reasons": reasons})
    ranked.sort(key=lambda item: item["valueScore"], reverse=True)

    confident = [item for item in ranked if float(item.get("matchConfidence") or 0) >= 70]
    price_pool = confident or ranked
    best_price = min(price_pool, key=lambda item: float(item["currentPrice"]))
    best_value = ranked[0]

    spec_pool = [
        item
        for item in ranked
        if float(item.get("matchConfidence") or 0) >= 80 and not item.get("isSimulated")
    ] or ranked
    best_spec = max(
        spec_pool,
        key=lambda item: (float(item.get("matchConfidence") or 0) * float(item.get("reliabilityScore") or 0.8))
        / float(item["currentPrice"]),
    )

    historical_candidates = [item for item in ranked if item.get("historicalMin") is not None]
    best_historical = None
    if historical_candidates:
        best_historical = min(
            historical_candidates,
            key=lambda item: float(item["currentPrice"]) - float(item["historicalMin"]),
        )

    def pack(item: dict | None, label: str) -> dict | None:
        if item is None:
            return None
        return {
            "label": label,
            "listingId": item.get("listingId"),
            "retailerName": item.get("retailerName"),
            "currentPrice": item.get("currentPrice"),
            "valueScore": item.get("valueScore"),
            "isSimulated": bool(item.get("isSimulated")),
            "explanation": " ".join(item.get("reasons") or []),
        }

    return {
        "bestCurrentPrice": pack(best_price, "Best current price"),
        "bestOverallValue": pack(best_value, "Best overall value"),
        "bestSpecificationValue": pack(best_spec, "Best specification-to-price ratio"),
        "bestHistoricalDeal": pack(best_historical, "Best historical deal"),
        "explanations": [
            "Recommendations use a weighted rule model. The lowest price is only selected when match confidence and availability are acceptable.",
            "Machine-learning ranking is intentionally not used until verified purchase outcomes exist.",
        ],
    }
