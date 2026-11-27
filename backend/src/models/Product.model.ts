import mongoose, { Document, Schema } from "mongoose";

export const PRODUCT_CATEGORIES = [
  "Smartphones",
  "Laptops",
  "Electronics",
  "Fashion",
  "Home Appliances",
  "Accessories",
  "Other",
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export interface IProduct extends Document {
  name: string;
  slug: string;
  brand: string;
  category: ProductCategory;
  modelNumber?: string;
  matchingKey?: string;
  description?: string;
  primaryImage?: string;
  specifications: Map<string, string>;
  status: "active" | "archived";
  createdAt: Date;
  updatedAt: Date;
}

const productSchema = new Schema<IProduct>(
  {
    name: {
      type: String,
      required: [true, "Product name is required"],
      trim: true,
      maxlength: 250,
    },
    slug: {
      type: String,
      required: [true, "Product slug is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },
    brand: {
      type: String,
      required: [true, "Brand is required"],
      trim: true,
      maxlength: 100,
    },
    category: {
      type: String,
      enum: PRODUCT_CATEGORIES,
      required: [true, "Category is required"],
      default: "Other",
    },
    modelNumber: {
      type: String,
      trim: true,
      uppercase: true,
    },
    matchingKey: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 3000,
    },
    primaryImage: {
      type: String,
      trim: true,
    },
    specifications: {
      type: Map,
      of: String,
      default: () => new Map<string, string>(),
    },
    status: {
      type: String,
      enum: ["active", "archived"],
      default: "active",
      index: true,
    },
  },
  {
    timestamps: true,
    collection: "products",
  }
);

productSchema.index(
  { name: "text", brand: "text", modelNumber: "text", description: "text" },
  { weights: { name: 10, modelNumber: 8, brand: 6, description: 2 } }
);
productSchema.index({ category: 1, brand: 1 });

export const Product = mongoose.model<IProduct>("Products", productSchema);
