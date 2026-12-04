import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BellRing,
  CheckCircle2,
  Cpu,
  Headphones,
  Home as HomeIcon,
  Laptop,
  Layers,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Tv,
} from "lucide-react";
import { HeroSearchBar } from "@/components/landing/HeroSearchBar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";

const steps = [
  {
    step: "01",
    title: "Multi-Source Discovery",
    description:
      "Independent retailer providers query authorized APIs, product feeds, and permitted sources—marking unavailable feeds honestly.",
    icon: Layers,
  },
  {
    step: "02",
    title: "Hybrid AI Product Matching",
    description:
      "Attribute extraction (RAM, storage, model code) combined with TF-IDF and Sentence Transformer embeddings groups identical variants.",
    icon: Cpu,
  },
  {
    step: "03",
    title: "Price Tracking & Alerts",
    description:
      "Monitor verified historical prices over time, inspect weighted deal recommendations, and trigger target-price notifications.",
    icon: BellRing,
  },
];

const features = [
  {
    title: "Semantic Product Matching",
    description:
      "Distinguishes 128GB vs 256GB variants automatically while uniting differently worded listings with confidence scores.",
    icon: Sparkles,
  },
  {
    title: "Verified Historical Analytics",
    description:
      "Interactive Recharts timelines showing lowest, highest, and average prices over 7d, 30d, 3m, 6m, and 1y ranges.",
    icon: BarChart3,
  },
  {
    title: "Explainable Recommendations",
    description:
      "Ranks offers by current price, historical discount, seller reliability, delivery terms, and match confidence—not just lowest sticker price.",
    icon: ShieldCheck,
  },
  {
    title: "Target-Price Watchlists",
    description:
      "Save products to your wishlist, set desired target prices, and receive deduplicated in-app or email notifications.",
    icon: BellRing,
  },
];

const retailers = [
  { name: "Amazon India", source: "Official / Affiliate Provider" },
  { name: "Flipkart", source: "Affiliate Feed Provider" },
  { name: "Croma", source: "Permitted Catalog Provider" },
  { name: "Reliance Digital", source: "Permitted Catalog Provider" },
];

const categories = [
  { name: "Smartphones", icon: Smartphone, count: "Compare flagship & mid-range models" },
  { name: "Laptops", icon: Laptop, count: "Track RAM/SSD variants accurately" },
  { name: "Electronics", icon: Tv, count: "Monitors, TVs, cameras & audio" },
  { name: "Home Appliances", icon: HomeIcon, count: "Smart ACs, washers & kitchen" },
  { name: "Accessories", icon: Headphones, count: "Earbuds, chargers & peripherals" },
  { name: "Fashion", icon: ShoppingBag, count: "Footwear, watches & everyday wear" },
];

const illustrativeOffers = [
  { platform: "Flipkart", price: "₹98,499", confidence: "96% match", tag: "Best Overall Value" },
  { platform: "Amazon India", price: "₹99,999", confidence: "96% match", tag: "Fast Delivery" },
  { platform: "Croma", price: "₹1,02,000", confidence: "94% match", tag: "Verified Storefront" },
];

export default function HomePage() {
  return (
    <div className="flex flex-col">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-gradient-to-b from-slate-50 via-white to-blue-50/40 dark:border-slate-800 dark:from-[#070B14] dark:via-[#0B1530]/40 dark:to-[#070B14]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <Badge variant="teal" className="mb-5">
              <Sparkles className="h-3.5 w-3.5" />
              AI-Powered Shopping Intelligence
            </Badge>
            <h1 className="text-4xl font-bold tracking-tight text-[#0B1530] dark:text-white sm:text-5xl lg:text-6xl">
              Compare Real Prices Across Platforms with{" "}
              <span className="bg-gradient-to-r from-[#2563EB] to-[#0D9488] bg-clip-text text-transparent">
                AI Precision
              </span>
            </h1>
            <p className="mt-5 text-base leading-relaxed text-slate-600 dark:text-slate-300 sm:text-lg">
              PriceWise matches equivalent product variants across major retailers, tracks
              verified price history, and explains which deal truly delivers the best value.
            </p>
            <div className="mt-8">
              <HeroSearchBar />
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#0D9488]" />
                Timestamped price verification
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#0D9488]" />
                Variant-aware AI matching
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#0D9488]" />
                Zero fabricated price data
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* How PriceWise Works */}
      <section className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <Badge variant="blue">Workflow</Badge>
          <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            How PriceWise Works
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            End-to-end collection, hybrid ML matching, and continuous price monitoring.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {steps.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.step} className="relative overflow-hidden">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB] dark:bg-blue-950/60 dark:text-blue-400">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-mono text-xs font-semibold text-slate-400">
                      STEP {item.step}
                    </span>
                  </div>
                  <CardTitle className="pt-3">{item.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="leading-relaxed">
                    {item.description}
                  </CardDescription>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Illustrative Comparison Preview */}
      <section className="border-y border-slate-200/80 bg-white py-16 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div className="space-y-4">
              <Badge variant="warning">Illustrative Example — Not Live Prices</Badge>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                Transparent Multi-Platform Matching & Value Scoring
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Different retailers format product titles differently. PriceWise extracts core
                specifications, computes a matching confidence score, and evaluates seller
                reliability alongside historical lows before recommending an offer.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link href="/search">
                  <Button variant="primary">
                    Explore Catalog
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/review-demo">
                  <Button variant="outline">
                    See AI review demo
                    <Sparkles className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/register">
                  <Button variant="outline">Create Free Account</Button>
                </Link>
              </div>
            </div>

            <Card className="border-slate-200 shadow-md dark:border-slate-800">
              <CardHeader className="border-b border-slate-100 pb-4 dark:border-slate-800">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <CardDescription className="text-xs uppercase tracking-wider">
                      Matched Product Group (Sample Illustration)
                    </CardDescription>
                    <CardTitle className="mt-1">
                      Samsung Galaxy S24 Ultra 256GB
                    </CardTitle>
                  </div>
                  <Badge variant="teal">96% AI Confidence</Badge>
                </div>
              </CardHeader>
              <CardContent className="divide-y divide-slate-100 pt-2 dark:divide-slate-800">
                {illustrativeOffers.map((offer) => (
                  <div
                    key={offer.platform}
                    className="flex items-center justify-between py-3.5"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {offer.platform}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {offer.confidence} • {offer.tag}
                      </p>
                    </div>
                    <span className="text-base font-bold text-[#0B1530] dark:text-blue-400">
                      {offer.price}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Core Features */}
      <section className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <Badge variant="teal">Capabilities</Badge>
          <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            Built for Confident Purchasing Decisions
          </h2>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <Card key={feature.title}>
                <CardHeader>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-[#0D9488] dark:bg-teal-950/60 dark:text-teal-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <CardTitle className="pt-3 text-base">{feature.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="leading-relaxed">
                    {feature.description}
                  </CardDescription>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Popular Categories & Supported Retailers */}
      <section className="border-t border-slate-200/80 bg-white py-16 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <Badge variant="blue">Categories</Badge>
              <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Popular Product Categories
              </h2>
            </div>
            <Link
              href="/search"
              className="inline-flex items-center gap-1 text-sm font-medium text-[#2563EB] hover:underline"
            >
              Browse all categories
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((cat) => {
              const Icon = cat.icon;
              return (
                <Link
                  key={cat.name}
                  href={`/search?category=${encodeURIComponent(cat.name)}`}
                >
                  <Card className="hover:border-[#2563EB]/50 hover:shadow-md">
                    <CardContent className="flex items-center gap-4 p-5">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#0B1530] dark:bg-slate-800 dark:text-blue-400">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {cat.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {cat.count}
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>

          <div className="mt-14 rounded-2xl border border-slate-200 bg-slate-50 p-6 dark:border-slate-800 dark:bg-slate-900/80 sm:p-8">
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
              <div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                  Modular Retailer Provider Architecture
                </h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  Independent adapters prioritize official APIs and authorized feeds, with
                  clear health & availability reporting.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {retailers.map((retailer) => (
                  <div
                    key={retailer.name}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-950"
                  >
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {retailer.name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {retailer.source}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
