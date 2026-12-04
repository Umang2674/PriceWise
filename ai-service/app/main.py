from fastapi import FastAPI
from pydantic import BaseModel, Field, field_validator

from app.matching.engine import embedding_similarity, match_listing, match_listings
from app.recommendations.engine import recommend_offers
from app.reviews.classifiers import analyze_reviews, model_metadata
from app.reviews.engine import compare_products

app = FastAPI(
    title="PriceWise AI Service",
    version="1.0.0",
    description="Hybrid product matching and explainable recommendations for PriceWise",
)


class VariantIn(BaseModel):
    id: str | None = None
    name: str = ""
    brand: str | None = None
    skuName: str | None = None
    modelNumber: str | None = None
    attributes: dict[str, str] | None = None


class ListingIn(BaseModel):
    id: str | None = None
    title: str


class MatchProductsRequest(BaseModel):
    variant: VariantIn
    listings: list[ListingIn] = Field(default_factory=list)


class SimilarityRequest(BaseModel):
    left: str
    right: str
    brand: str | None = None
    ram: str | None = None
    storage: str | None = None
    modelNumber: str | None = None


class RecommendationRequest(BaseModel):
    offers: list[dict] = Field(default_factory=list)


class ReviewIn(BaseModel):
    text: str = Field(min_length=1, max_length=3000)
    rating: float = Field(ge=1, le=5)

    @field_validator("text")
    @classmethod
    def require_non_blank_text(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Review text cannot be blank")
        return value.strip()


class RatingAggregateIn(BaseModel):
    rating: float = Field(ge=1, le=5)
    count: int = Field(ge=1, le=100_000_000)
    source: str = Field(min_length=1, max_length=120)


class ReviewProductIn(BaseModel):
    productId: str = Field(min_length=1, max_length=100)
    name: str = Field(min_length=1, max_length=250)
    variantName: str | None = Field(default=None, max_length=200)
    currentPrice: float | None = Field(default=None, gt=0)
    priceIsSimulated: bool = False
    ratings: list[RatingAggregateIn] = Field(default_factory=list, max_length=10)
    reviews: list[ReviewIn] = Field(default_factory=list, max_length=200)


class ReviewComparisonRequest(BaseModel):
    products: list[ReviewProductIn] = Field(min_length=1, max_length=6)


class ReviewAnalysisIn(BaseModel):
    text: str = Field(min_length=1, max_length=3000)
    rating: float | None = Field(default=None, ge=1, le=5)

    @field_validator("text")
    @classmethod
    def require_non_blank_text(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Review text cannot be blank")
        return value.strip()


@app.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "pricewise-ai"}


@app.post("/match")
@app.post("/api/ai/match-products")
def match_products(payload: MatchProductsRequest) -> dict:
    matches = match_listings(payload.variant.model_dump(), [item.model_dump() for item in payload.listings])
    return {"success": True, "data": {"matches": matches}}


@app.post("/similarity")
@app.post("/api/ai/similarity")
def similarity(payload: SimilarityRequest) -> dict:
    scored = match_listing(
        payload.left,
        payload.right,
        brand_hint=payload.brand,
        ram_hint=payload.ram,
        storage_hint=payload.storage,
        model_hint=payload.modelNumber,
    )
    semantic, backend = embedding_similarity(payload.left, payload.right)
    return {
        "success": True,
        "data": {**scored, "cosine": round(semantic, 4), "embeddingBackend": backend},
    }


@app.post("/recommendations")
@app.post("/api/ai/recommendations")
def recommendations(payload: RecommendationRequest) -> dict:
    return {"success": True, "data": recommend_offers(payload.offers)}


@app.post("/review-comparison")
def review_comparison(payload: ReviewComparisonRequest) -> dict:
    return {
        "success": True,
        "data": compare_products(
            [product.model_dump() for product in payload.products]
        ),
    }


@app.post("/review-analysis")
def review_analysis(payload: ReviewAnalysisIn) -> dict:
    result = analyze_reviews(
        [payload.model_dump()], include_feature_preview=True
    )[0]
    return {
        "success": True,
        "data": {
            **result,
            "modelVersion": model_metadata()["modelVersion"],
            "notice": (
                "Predictions are estimates from labeled text datasets, not proof "
                "that a review is true, false, or fraudulent."
            ),
        },
    }
