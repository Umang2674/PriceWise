"use client";

import * as React from "react";
import {
  AlertTriangle,
  ArrowDown,
  BrainCircuit,
  CheckCircle2,
  LoaderCircle,
  MessageSquare,
  Sparkles,
  Star,
  Tags,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { apiRequest } from "@/services/api";

type Sentiment = "positive" | "neutral" | "negative";

interface DemoReview {
  id: number;
  author: string;
  rating: number;
  text: string;
}

interface ReviewAnalysis {
  sentiment: Sentiment;
  sentimentConfidence: number;
  syntheticReviewProbability: number;
  syntheticReviewLike: boolean;
  sarcasmProbability: number;
  sarcasmLikely: boolean;
  ratingSentimentMismatch: boolean | null;
  modelVersion: string;
  notice: string;
  tfidfFeaturePreview: {
    featureCount: number;
    topFeatures: Array<{ term: string; weight: number }>;
  };
}

interface AnalyzedReview extends DemoReview {
  analysis: ReviewAnalysis;
}

const initialDemoReviews: DemoReview[] = [
  {
    id: 1,
    author: "Aarav M.",
    rating: 5,
    text: "The battery lasts all day, and the screen is bright and easy to read.",
  },
  {
    id: 2,
    author: "Maya R.",
    rating: 4,
    text: "working quite good for a low price phone.",
  },
  {
    id: 3,
    author: "Kabir S.",
    rating: 1,
    text: "Poor performance, average camera quality, and disappointing battery life—not worth the price",
  },
  {
    id: 4,
    author: "Isha P.",
    rating: 4,
    text: "Setup was simple and it works well. The included cable is quite short.",
  },
  {
    id: 5,
    author: "Dev N.",
    rating: 1,
    text: "Amazing, another phone that freezes whenever I open the camera.",
  },
];

const demoPriceRange = {
  productPrice: 15999,
  lowestPrice: 14999,
  highestPrice: 19999,
};

const sentimentStyles: Record<Sentiment, string> = {
  positive: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  neutral: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  negative: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200",
};

function percentage(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

function StepHeading({
  number,
  title,
  detail,
}: {
  number: string;
  title: string;
  detail: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-200">
        {number}
      </span>
      <div>
        <h3 className="font-semibold text-slate-900 dark:text-white">{title}</h3>
        <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">{detail}</p>
      </div>
    </div>
  );
}

export default function ReviewDemoPage() {
  const [demoReviews, setDemoReviews] = React.useState(initialDemoReviews);
  const [results, setResults] = React.useState<AnalyzedReview[]>([]);
  const [progress, setProgress] = React.useState(0);
  const [analyzing, setAnalyzing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const sentimentCounts = results.reduce(
    (counts, result) => {
      counts[result.analysis.sentiment] += 1;
      return counts;
    },
    { positive: 0, neutral: 0, negative: 0 }
  );
  const hasResults = results.length > 0;
  const allComplete = results.length === demoReviews.length;
  const averageRating =
    demoReviews.reduce((total, review) => total + review.rating, 0) / demoReviews.length;
  const analyzedAverageRating =
    results.length > 0
      ? results.reduce((total, result) => total + result.rating, 0) / results.length
      : averageRating;
  const positiveShare = hasResults
    ? (sentimentCounts.positive + 0.5 * sentimentCounts.neutral) / results.length
    : null;
  const reviewScore =
    allComplete && positiveShare !== null
      ? Number(((0.7 * (analyzedAverageRating / 5) + 0.3 * positiveShare) * 100).toFixed(1))
      : null;
  const relativePriceScore =
    demoPriceRange.highestPrice === demoPriceRange.lowestPrice
      ? 100
      : Number(
          (
            ((demoPriceRange.highestPrice - demoPriceRange.productPrice) /
              (demoPriceRange.highestPrice - demoPriceRange.lowestPrice)) *
            100
          ).toFixed(1)
        );
  const blendedScore =
    reviewScore === null
      ? null
      : Number((0.7 * reviewScore + 0.3 * relativePriceScore).toFixed(1));
  const finalScore =
    blendedScore === null ? null : Number((blendedScore * 0.85).toFixed(1));

  const analyzeReviews = async () => {
    const reviewsToAnalyze = [...demoReviews];
    setAnalyzing(true);
    setProgress(0);
    setResults([]);
    setError(null);
    const analyzed: AnalyzedReview[] = [];

    try {
      for (const [index, review] of reviewsToAnalyze.entries()) {
        setProgress(index + 1);
        const response = await apiRequest<ReviewAnalysis>("/ai/review-analysis", {
          method: "POST",
          body: JSON.stringify({ text: review.text, rating: review.rating }),
        });
        analyzed.push({ ...review, analysis: response.data });
        setResults([...analyzed]);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not analyze the sample reviews.");
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-7">
        <Badge variant="teal" className="mb-3">
          <Sparkles className="h-3.5 w-3.5" />
          AI review walkthrough
        </Badge>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
          From customer comments to AI predictions
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600 dark:text-slate-300">
          See sample product comments on the left and follow how the review model turns their text
          into weighted features and sentiment predictions on the right.
        </p>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-slate-100 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-800/40">
            <div className="flex items-center justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <MessageSquare className="h-5 w-5 text-blue-600" />
                  Customer reviews
                </CardTitle>
                <CardDescription className="mt-1">Nova X5 · Sample product page</CardDescription>
              </div>
              <Badge variant="outline">Demo content</Badge>
            </div>
            <div className="flex items-center gap-2 pt-2 text-sm">
              <span className="font-bold text-slate-900 dark:text-white">
                {averageRating.toFixed(1)}
              </span>
              <span className="flex items-center text-amber-500" aria-label="Average sample rating">
                {Array.from({ length: 5 }, (_, index) => (
                  <Star
                    key={index}
                    className={`h-4 w-4 ${index < Math.round(averageRating) ? "fill-current" : ""}`}
                  />
                ))}
              </span>
              <span className="text-xs text-slate-500">{demoReviews.length} editable sample reviews</span>
            </div>
          </CardHeader>
          <CardContent className="divide-y divide-slate-100 p-0 dark:divide-slate-800">
            {demoReviews.map((review) => (
              <article key={review.id} className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      Review {String(review.id).padStart(2, "0")}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    Demo comment
                  </span>
                </div>
                <label className="mt-3 block space-y-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                  Comment text
                  <textarea
                    value={review.text}
                    maxLength={3000}
                    rows={3}
                    disabled={analyzing}
                    onChange={(event) => {
                      const text = event.target.value;
                      setDemoReviews((current) =>
                        current.map((item) => item.id === review.id ? { ...item, text } : item)
                      );
                      setResults([]);
                      setError(null);
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal leading-5 text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </label>
                <label className="mt-2 flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                  Star rating
                  <select
                    value={review.rating}
                    disabled={analyzing}
                    onChange={(event) => {
                      const rating = Number(event.target.value);
                      setDemoReviews((current) =>
                        current.map((item) => item.id === review.id ? { ...item, rating } : item)
                      );
                      setResults([]);
                      setError(null);
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {[1, 2, 3, 4, 5].map((rating) => (
                      <option key={rating} value={rating}>{rating} / 5</option>
                    ))}
                  </select>
                </label>
                <p className="mt-2 text-xs text-slate-500">{review.author} · Demo reviewer</p>
              </article>
            ))}
          </CardContent>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader className="pb-4">
              <CardTitle>How the AI processes these comments</CardTitle>
              <CardDescription>
                Run the sample comments through the review-classification endpoint.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4 dark:border-blue-900 dark:bg-blue-950/30">
                <StepHeading
                  number="1"
                  title="Review text"
                  detail={`${demoReviews.length} editable sample comments and their star ratings are sent to the backend one at a time. Edit them on the left, then analyze again.`}
                />
              </div>

              <div className="flex justify-center text-slate-300 dark:text-slate-600">
                <ArrowDown className="h-4 w-4" />
              </div>

              <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                <StepHeading
                  number="2"
                  title="TF-IDF features"
                  detail="Text becomes sparse, weighted values for words and phrases. This is not a binary conversion."
                />
                {hasResults && (
                  <div className="mt-4 space-y-3">
                    {results.map(({ id, analysis }) => (
                      <div key={id} className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/70">
                        <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                          Review {String(id).padStart(2, "0")} · {analysis.tfidfFeaturePreview.featureCount}{" "}
                          non-zero features
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {analysis.tfidfFeaturePreview.topFeatures.map((feature) => (
                            <span
                              key={feature.term}
                              className="rounded-md bg-white px-2 py-1 text-[11px] text-slate-600 shadow-sm dark:bg-slate-900 dark:text-slate-300"
                            >
                              {feature.term} · {feature.weight.toFixed(3)}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-center text-slate-300 dark:text-slate-600">
                <ArrowDown className="h-4 w-4" />
              </div>

              <div className="rounded-xl border border-teal-100 bg-teal-50/50 p-4 dark:border-teal-900 dark:bg-teal-950/20">
                <StepHeading
                  number="3"
                  title="Logistic Regression predictions"
                  detail="The trained classifiers estimate sentiment and separate generated-style and sarcasm signals."
                />
                {hasResults && (
                  <div className="mt-4 space-y-2">
                    {results.map(({ id, analysis }) => (
                      <div
                        key={id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-3 dark:bg-slate-900"
                      >
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                          Review {String(id).padStart(2, "0")}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${sentimentStyles[analysis.sentiment]}`}
                          >
                            {analysis.sentiment} · {percentage(analysis.sentimentConfidence)}
                          </span>
                          <Badge variant={analysis.syntheticReviewLike ? "warning" : "outline"}>
                            Generated-style {percentage(analysis.syntheticReviewProbability)}
                          </Badge>
                          <Badge variant={analysis.sarcasmLikely ? "warning" : "outline"}>
                            Sarcasm {percentage(analysis.sarcasmProbability)}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-center text-slate-300 dark:text-slate-600">
                <ArrowDown className="h-4 w-4" />
              </div>

              <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                <StepHeading
                  number="4"
                  title="Sentiment summary"
                  detail="Count the model's text sentiment predictions across the analyzed comments."
                />
                {hasResults && (
                  <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                    {(["positive", "neutral", "negative"] as const).map((sentiment) => (
                      <div key={sentiment} className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800">
                        <p className="text-xl font-bold text-slate-900 dark:text-white">
                          {sentimentCounts[sentiment]}
                        </p>
                        <p className={`text-xs capitalize ${sentimentStyles[sentiment].split(" ")[1]}`}>
                          {sentiment}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 dark:border-indigo-900 dark:bg-indigo-950/20">
                <StepHeading
                  number="5"
                  title="Combine review and price (70/30)"
                  detail="Blend the review score with a relative price score to demonstrate the final ranking formula."
                />
                <div className="mt-4 space-y-3">
                  <p className="rounded-lg bg-white p-3 font-mono text-xs leading-5 text-slate-700 dark:bg-slate-900 dark:text-slate-200">
                    Review score = 70% normalized star rating + 30% sentiment share (neutral counts as half)
                    <br />
                    Final score = 70% review score + 30% relative price score
                  </p>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-white p-3 dark:bg-slate-900">
                      <p className="text-[11px] text-slate-500">Review score</p>
                      <p className="mt-1 font-bold text-slate-900 dark:text-white">
                        {reviewScore === null ? "—" : `${reviewScore}/100`}
                      </p>
                    </div>
                    <div className="rounded-lg bg-white p-3 dark:bg-slate-900">
                      <p className="text-[11px] text-slate-500">Price score</p>
                      <p className="mt-1 font-bold text-slate-900 dark:text-white">
                        {relativePriceScore}/100
                      </p>
                    </div>
                    <div className="rounded-lg bg-white p-3 dark:bg-slate-900">
                      <p className="text-[11px] text-slate-500">Final demo score</p>
                      <p className="mt-1 font-bold text-indigo-700 dark:text-indigo-300">
                        {finalScore === null ? "—" : `${finalScore}/100`}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">
                    Demo price: ₹{demoPriceRange.productPrice.toLocaleString("en-IN")} against an
                    alternative range of ₹{demoPriceRange.lowestPrice.toLocaleString("en-IN")}–
                    ₹{demoPriceRange.highestPrice.toLocaleString("en-IN")}. This produces the
                    relative price score above. Demo prices are simulated, so the blended score
                    receives the system&apos;s 15% simulated-price penalty. If prices can&apos;t be
                    compared, the system uses the review score alone.
                  </p>
                </div>
              </div>

              {error && (
                <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-200">
                  {error}
                </p>
              )}
              {analyzing && (
                <p aria-live="polite" className="flex items-center gap-2 text-sm text-blue-700 dark:text-blue-300">
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                  Analyzing comment {progress} of {demoReviews.length}…
                </p>
              )}
              {allComplete && (
                <p className="flex items-center gap-2 text-xs text-slate-500">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  All sample comments analyzed by {results[0]?.analysis.modelVersion}.
                </p>
              )}

              <Button
                type="button"
                onClick={() => void analyzeReviews()}
                isLoading={analyzing}
                disabled={analyzing}
                className="w-full"
              >
                <BrainCircuit className="h-4 w-4" />
                {allComplete ? "Run the demo again" : "Analyze sample comments"}
              </Button>
            </CardContent>
          </Card>

          <p className="flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            These are sample comments, not live retailer reviews. Generated-style and sarcasm
            predictions are experimental text signals; they do not prove a review is fake or
            truthful. A comment&apos;s sentiment prediction is separate from its star rating.
          </p>

          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Tags className="h-4 w-4" />
            The feature weights and predictions above come from the review model&apos;s API response.
          </div>
        </div>
      </div>
    </div>
  );
}
