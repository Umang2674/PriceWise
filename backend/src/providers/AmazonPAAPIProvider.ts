/**
 * AmazonPAAPIProvider — Amazon Product Advertising API v5 (SearchItems).
 *
 * Uses built-in Node.js `crypto` for AWS Signature Version 4 signing (zero extra deps).
 * Activated automatically when AMAZON_PA_ACCESS_KEY, AMAZON_PA_SECRET_KEY, and
 * AMAZON_PARTNER_TAG are set in .env.
 */

import crypto from "node:crypto";
import type { IRetailerProvider, ProviderListing, ProviderResult } from "./IRetailerProvider.js";
import { fetchWithTimeout, parseInrPrice } from "./providerUtils.js";

function hmac(key: crypto.BinaryLike, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data, "utf8").digest();
}

function sha256Hex(data: string): string {
  return crypto.createHash("sha256").update(data, "utf8").digest("hex");
}

interface AmazonSearchItem {
  DetailPageURL?: string;
  ItemInfo?: {
    Title?: { DisplayValue?: string };
    ByLineInfo?: { Brand?: { DisplayValue?: string } };
  };
  Images?: {
    Primary?: {
      Large?: { URL?: string };
      Medium?: { URL?: string };
    };
  };
  Offers?: {
    Listings?: Array<{
      Price?: { Amount?: number; Savings?: { Percentage?: number } };
      SavingBasis?: { Amount?: number };
      Availability?: { Type?: string; Message?: string };
      DeliveryInfo?: { IsFreeShippingEligible?: boolean };
      MerchantInfo?: { Name?: string };
    }>;
  };
}

export class AmazonPAAPIProvider implements IRetailerProvider {
  readonly retailerCode = "amazon_in_live";
  readonly displayName = "Amazon India (PA-API v5)";
  readonly isSimulated = false as const;

  private readonly accessKey: string;
  private readonly secretKey: string;
  private readonly partnerTag: string;
  private readonly host: string;
  private readonly region: string;
  private readonly timeoutMs: number;

  constructor(opts: {
    accessKey: string;
    secretKey: string;
    partnerTag: string;
    host?: string;
    region?: string;
    timeoutMs?: number;
  }) {
    this.accessKey = opts.accessKey;
    this.secretKey = opts.secretKey;
    this.partnerTag = opts.partnerTag;
    this.host = opts.host ?? "webservices.amazon.in";
    this.region = opts.region ?? "eu-west-1";
    this.timeoutMs = opts.timeoutMs ?? 10000;
  }

  private signHeaders(payload: string, now = new Date()): Record<string, string> {
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
    const dateStamp = amzDate.slice(0, 8);
    const service = "ProductAdvertisingAPI";
    const amzTarget = "com.amazon.paapi5.v1.ProductAdvertisingAPIv1.SearchItems";
    const path = "/paapi5/searchitems";

    const canonicalHeaders =
      `content-encoding:amz-1.0\n` +
      `content-type:application/json; charset=utf-8\n` +
      `host:${this.host}\n` +
      `x-amz-date:${amzDate}\n` +
      `x-amz-target:${amzTarget}\n`;
    const signedHeaders = "content-encoding;content-type;host;x-amz-date;x-amz-target";
    const canonicalRequest = [
      "POST",
      path,
      "",
      canonicalHeaders,
      signedHeaders,
      sha256Hex(payload),
    ].join("\n");

    const credentialScope = `${dateStamp}/${this.region}/${service}/aws4_request`;
    const stringToSign = [
      "AWS4-HMAC-SHA256",
      amzDate,
      credentialScope,
      sha256Hex(canonicalRequest),
    ].join("\n");

    const kDate = hmac(`AWS4${this.secretKey}`, dateStamp);
    const kRegion = hmac(kDate, this.region);
    const kService = hmac(kRegion, service);
    const kSigning = hmac(kService, "aws4_request");
    const signature = crypto
      .createHmac("sha256", kSigning)
      .update(stringToSign, "utf8")
      .digest("hex");

    const authorization = `AWS4-HMAC-SHA256 Credential=${this.accessKey}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

    return {
      "Content-Encoding": "amz-1.0",
      "Content-Type": "application/json; charset=utf-8",
      Host: this.host,
      "X-Amz-Date": amzDate,
      "X-Amz-Target": amzTarget,
      Authorization: authorization,
    };
  }

  async fetchListings(query: string, limit = 10): Promise<ProviderResult> {
    const fetchedAt = new Date().toISOString();
    const start = Date.now();

    try {
      const marketplace = this.host.endsWith(".in")
        ? "www.amazon.in"
        : this.host.replace(/^webservices\./, "www.");

      const body = JSON.stringify({
        Keywords: query,
        SearchIndex: "All",
        ItemCount: Math.min(10, Math.max(1, limit)),
        PartnerTag: this.partnerTag,
        PartnerType: "Associates",
        Marketplace: marketplace,
        Resources: [
          "ItemInfo.Title",
          "ItemInfo.ByLineInfo",
          "Images.Primary.Large",
          "Offers.Listings.Price",
          "Offers.Listings.SavingBasis",
          "Offers.Listings.Availability.Type",
          "Offers.Listings.DeliveryInfo.IsFreeShippingEligible",
          "Offers.Listings.MerchantInfo",
        ],
      });

      const headers = this.signHeaders(body);
      const response = await fetchWithTimeout(
        `https://${this.host}/paapi5/searchitems`,
        { method: "POST", headers, body },
        this.timeoutMs
      );

      if (!response.ok) {
        return {
          success: false,
          error: `Amazon PA-API HTTP ${response.status}`,
          errorCode: `HTTP_${response.status}`,
          listings: [],
          query,
          fetchedAt,
          durationMs: Date.now() - start,
        };
      }

      const data = (await response.json()) as {
        SearchResult?: { Items?: AmazonSearchItem[] };
        Errors?: Array<{ Message?: string }>;
      };

      if (data.Errors?.length && !data.SearchResult?.Items?.length) {
        return {
          success: false,
          error: data.Errors[0]?.Message || "Amazon PA-API returned an error",
          errorCode: "AMAZON_PAAPI_ERROR",
          listings: [],
          query,
          fetchedAt,
          durationMs: Date.now() - start,
        };
      }

      const listings: ProviderListing[] = [];
      for (const item of data.SearchResult?.Items ?? []) {
        const title = item.ItemInfo?.Title?.DisplayValue?.trim();
        const url = item.DetailPageURL;
        if (!title || !url) continue;

        const offer = item.Offers?.Listings?.[0];
        const currentPrice = parseInrPrice(offer?.Price?.Amount);
        const originalPrice = parseInrPrice(offer?.SavingBasis?.Amount);
        const availType = offer?.Availability?.Type?.toLowerCase();

        listings.push({
          retailerCode: this.retailerCode,
          retailerName: "Amazon India",
          retailerDomain: `https://${marketplace}`,
          title,
          brand: item.ItemInfo?.ByLineInfo?.Brand?.DisplayValue,
          url,
          currentPrice,
          originalPrice,
          discountPercentage: offer?.Price?.Savings?.Percentage ?? null,
          imageUrl: item.Images?.Primary?.Large?.URL ?? item.Images?.Primary?.Medium?.URL,
          sellerName: offer?.MerchantInfo?.Name ?? "Amazon",
          availability:
            availType === "now"
              ? "in_stock"
              : availType === "outofstock"
                ? "out_of_stock"
                : currentPrice !== null
                  ? "in_stock"
                  : "unknown",
          deliveryInfo: offer?.DeliveryInfo?.IsFreeShippingEligible
            ? "Free delivery available"
            : undefined,
          fetchedAt,
          isSimulated: false,
          dataSource: "official_api",
        });
      }

      return {
        success: true,
        listings,
        query,
        fetchedAt,
        durationMs: Date.now() - start,
      };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : String(err),
        errorCode: "AMAZON_REQUEST_FAILED",
        listings: [],
        query,
        fetchedAt,
        durationMs: Date.now() - start,
      };
    }
  }

  async healthCheck(): Promise<boolean> {
    return Boolean(this.accessKey && this.secretKey && this.partnerTag);
  }
}
