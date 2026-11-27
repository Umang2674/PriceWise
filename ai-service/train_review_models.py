"""Train PriceWise review classifiers from licensed text datasets."""

from __future__ import annotations

import json
import shutil
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen

import joblib
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline

ROOT = Path(__file__).resolve().parent
DATA_DIR = ROOT / "data"
ARTIFACT_DIR = ROOT / "artifacts"
MODEL_PATH = ARTIFACT_DIR / "review_classifiers.joblib"
REPORT_PATH = ARTIFACT_DIR / "review_model_training_report.json"

DATASETS = {
    "product_reviews": {
        "url": (
            "https://huggingface.co/datasets/debojit01/fake-review-dataset/"
            "resolve/main/fake_reviews.csv?download=true"
        ),
        "path": DATA_DIR / "fake_reviews.csv",
        "license": "MIT",
        "source": "debojit01/fake-review-dataset",
    },
    "sarcasm_headlines": {
        "url": (
            "https://huggingface.co/datasets/jokerdd0727/Sarcasm_Detection/"
            "resolve/main/Sarcasm_Headlines_Dataset_v2.json?download=true"
        ),
        "path": DATA_DIR / "sarcasm_headlines.jsonl",
        "license": "CC BY 4.0",
        "source": "jokerdd0727/Sarcasm_Detection (Rishabh Misra)",
    },
}


def _download_if_missing(path: Path, url: str) -> None:
    if path.exists() and path.stat().st_size > 0:
        return

    path.parent.mkdir(parents=True, exist_ok=True)
    temporary_path = path.with_suffix(path.suffix + ".part")
    request = Request(url, headers={"User-Agent": "PriceWise educational ML project"})
    with urlopen(request, timeout=60) as response, temporary_path.open("wb") as output:
        shutil.copyfileobj(response, output)
    if temporary_path.stat().st_size < 1000:
        temporary_path.unlink(missing_ok=True)
        raise ValueError(f"Dataset download was unexpectedly small: {path.name}")
    temporary_path.replace(path)


def _deduplicate(
    texts: list[str], labels: list[str]
) -> tuple[list[str], list[str], dict[str, int]]:
    grouped: dict[str, tuple[str, set[str]]] = {}
    for text, label in zip(texts, labels):
        clean_text = str(text).strip()
        if not clean_text:
            continue
        key = " ".join(clean_text.casefold().split())
        if key in grouped:
            grouped[key][1].add(label)
        else:
            grouped[key] = (clean_text, {label})

    usable = [(text, next(iter(values))) for text, values in grouped.values() if len(values) == 1]
    conflicts = sum(len(values) > 1 for _, values in grouped.values())
    return (
        [text for text, _ in usable],
        [label for _, label in usable],
        {"uniqueTexts": len(grouped), "conflictingTextsRemoved": conflicts},
    )


def _new_classifier() -> Pipeline:
    return Pipeline(
        [
            (
                "tfidf",
                TfidfVectorizer(
                    lowercase=True,
                    strip_accents="unicode",
                    ngram_range=(1, 2),
                    min_df=2,
                    max_features=50000,
                    sublinear_tf=True,
                ),
            ),
            (
                "classifier",
                LogisticRegression(
                    class_weight="balanced",
                    max_iter=500,
                    random_state=42,
                    solver="liblinear",
                ),
            ),
        ]
    )


def _train_classifier(
    name: str, texts: list[str], labels: list[str]
) -> tuple[Pipeline, dict]:
    if len(set(labels)) < 2:
        raise ValueError(f"{name} requires at least two label classes")

    train_texts, test_texts, train_labels, test_labels = train_test_split(
        texts,
        labels,
        test_size=0.2,
        random_state=42,
        stratify=labels,
    )
    evaluation_model = _new_classifier()
    evaluation_model.fit(train_texts, train_labels)
    predictions = evaluation_model.predict(test_texts)
    report = {
        "datasetRows": len(texts),
        "trainRows": len(train_texts),
        "testRows": len(test_texts),
        "classCounts": pd.Series(labels).value_counts().sort_index().to_dict(),
        "accuracy": round(float(accuracy_score(test_labels, predictions)), 4),
        "classificationReport": classification_report(
            test_labels, predictions, output_dict=True, zero_division=0
        ),
        "confusionMatrix": confusion_matrix(
            test_labels, predictions, labels=sorted(set(labels))
        ).tolist(),
        "confusionMatrixLabels": sorted(set(labels)),
    }

    final_model = _new_classifier()
    final_model.fit(texts, labels)
    return final_model, report


def _load_product_reviews() -> tuple[dict[str, tuple[list[str], list[str]]], dict]:
    dataset = DATASETS["product_reviews"]
    _download_if_missing(dataset["path"], dataset["url"])
    frame = pd.read_csv(dataset["path"])
    required = {"label", "rating", "text_"}
    if not required.issubset(frame.columns):
        raise ValueError(f"Product review dataset is missing columns: {sorted(required)}")

    labels = frame["label"].astype(str).str.strip().str.upper()
    authenticity_labels = labels.map(
        {"CG": "computer_generated", "OR": "original", "REAL": "original"}
    )
    ratings = pd.to_numeric(frame["rating"], errors="coerce")
    sentiment_labels = ratings.map(
        lambda value: (
            "negative"
            if pd.notna(value) and value <= 2
            else "neutral"
            if pd.notna(value) and value < 4
            else "positive"
            if pd.notna(value) and value >= 4
            else None
        )
    )
    texts = frame["text_"].fillna("").astype(str).str.strip()

    training_data: dict[str, tuple[list[str], list[str]]] = {}
    cleaning: dict[str, dict[str, int]] = {}
    for model_name, target_labels in (
        ("synthetic_review", authenticity_labels),
        ("sentiment", sentiment_labels),
    ):
        valid = target_labels.notna() & texts.ne("")
        clean_texts, clean_labels, counts = _deduplicate(
            texts[valid].tolist(), target_labels[valid].astype(str).tolist()
        )
        training_data[model_name] = (clean_texts, clean_labels)
        cleaning[model_name] = counts

    return training_data, {
        "source": dataset["source"],
        "license": dataset["license"],
        "rawRows": len(frame),
        "cleaning": cleaning,
    }


def _load_sarcasm_headlines() -> tuple[list[str], list[str], dict]:
    dataset = DATASETS["sarcasm_headlines"]
    _download_if_missing(dataset["path"], dataset["url"])
    frame = pd.read_json(dataset["path"], lines=True)
    if not {"headline", "is_sarcastic"}.issubset(frame.columns):
        raise ValueError("Sarcasm dataset must contain headline and is_sarcastic columns")

    texts = frame["headline"].fillna("").astype(str).str.strip()
    labels = pd.to_numeric(frame["is_sarcastic"], errors="coerce").map(
        {0: "not_sarcastic", 1: "sarcastic"}
    )
    valid = labels.notna() & texts.ne("")
    clean_texts, clean_labels, counts = _deduplicate(
        texts[valid].tolist(), labels[valid].astype(str).tolist()
    )
    return clean_texts, clean_labels, {
        "source": dataset["source"],
        "license": dataset["license"],
        "rawRows": len(frame),
        "cleaning": counts,
    }


def train() -> dict:
    review_training_data, product_metadata = _load_product_reviews()
    sarcasm_texts, sarcasm_targets, sarcasm_metadata = _load_sarcasm_headlines()

    models = {}
    reports = {}
    for task, (texts, labels) in review_training_data.items():
        models[task], reports[task] = _train_classifier(task, texts, labels)
    models["sarcasm"], reports["sarcasm"] = _train_classifier(
        "sarcasm", sarcasm_texts, sarcasm_targets
    )

    trained_at = datetime.now(timezone.utc).isoformat()
    metadata = {
        "modelVersion": "pricewise-review-classifiers-v1",
        "trainedAt": trained_at,
        "method": "TF-IDF word unigrams/bigrams + logistic regression, trained from scratch",
        "pretrainedWeightsUsed": False,
        "decisionThreshold": 0.65,
        "datasets": {
            "synthetic_review": product_metadata,
            "sentiment": {
                **product_metadata,
                "labelDefinition": "rating <= 2 negative; rating 3 neutral; rating >= 4 positive",
            },
            "sarcasm": {
                **sarcasm_metadata,
                "textField": "headline only; source/article URL excluded",
            },
        },
        "evaluation": reports,
        "limitations": [
            "Computer-generated versus original labels do not establish factual truth or prove fraud.",
            "The sarcasm training set contains news headlines, not product reviews.",
            "Predictions on live product reviews are experimental and may not generalize across domains.",
        ],
    }

    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump({"metadata": metadata, "models": models}, MODEL_PATH, compress=3)
    REPORT_PATH.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    return metadata


if __name__ == "__main__":
    print(json.dumps(train(), indent=2))
