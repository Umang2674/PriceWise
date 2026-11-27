# PriceWise AI Service

## Train the review classifiers

The review classifiers are trained locally from scratch with scikit-learn TF-IDF
features and logistic regression. No pretrained text model or embedding weights
are used for review authenticity, sentiment, or sarcasm classification.

From the `ai-service` directory, run:

```powershell
.\.venv\Scripts\python.exe train_review_models.py
```

The script downloads the datasets into the ignored `data/` directory, performs a
stratified 80/20 holdout evaluation, then fits final classifiers on the cleaned
data. It saves:

- `artifacts/review_classifiers.joblib` — trained classifiers used by the API
- `artifacts/review_model_training_report.json` — dataset counts and held-out metrics

Dataset sources and attribution:

- [Fake Review Detection Dataset](https://huggingface.co/datasets/debojit01/fake-review-dataset),
  MIT license. Its labels distinguish computer-generated (CG) from original (OR)
  product reviews; they do not prove truthfulness.
- [News Headlines Dataset for Sarcasm Detection](https://huggingface.co/datasets/jokerdd0727/Sarcasm_Detection),
  CC BY 4.0. Original source and attribution: Rishabh Misra, [News Headlines
  Dataset for Sarcasm Detection](https://www.kaggle.com/datasets/rmisra/news-headlines-dataset-for-sarcasm-detection).

The sarcasm corpus contains headlines rather than product reviews, so results on
live product reviews are experimental and may not generalize. The authenticity
classifier estimates similarity to computer-generated examples; it cannot verify
facts or establish that a review is fraudulent. The service reports possible
signals only.

## Review analysis API

`POST /review-analysis` accepts a review's `text` and optional 1–5 `rating`.
`POST /review-comparison` applies the same local classifiers to stored review
samples and returns per-product counts without returning the original text.
