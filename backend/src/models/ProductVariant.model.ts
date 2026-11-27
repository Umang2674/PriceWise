import mongoose, { Document, Schema, Types } from "mongoose";

export interface IVariantAttributes {
  ram?: string;
  storage?: string;
  color?: string;
  size?: string;
  extra?: Map<string, string>;
}

export interface IProductVariant extends Document {
  productId: Types.ObjectId;
  skuName: string;
  attributes: IVariantAttributes;
  gtinOrAsin?: string;
  lowestCurrentPrice?: number;
  highestCurrentPrice?: number;
  lastUpdatedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const productVariantSchema = new Schema<IProductVariant>(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: "Products",
      required: [true, "productId is required"],
      index: true,
    },
    skuName: {
      type: String,
      required: [true, "skuName is required"],
      trim: true,
      maxlength: 200,
    },
    attributes: {
      ram: { type: String, trim: true },
      storage: { type: String, trim: true },
      color: { type: String, trim: true },
      size: { type: String, trim: true },
      extra: { type: Map, of: String },
    },
    gtinOrAsin: {
      type: String,
      trim: true,
      index: true,
    },
    lowestCurrentPrice: {
      type: Number,
      min: [0, "Price cannot be negative"],
    },
    highestCurrentPrice: {
      type: Number,
      min: [0, "Price cannot be negative"],
    },
    lastUpdatedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
    collection: "productVariants",
  }
);

productVariantSchema.index({ productId: 1, "attributes.storage": 1, "attributes.ram": 1 });
productVariantSchema.index({ lowestCurrentPrice: 1 });

export const ProductVariant = mongoose.model<IProductVariant>(
  "ProductVariants",
  productVariantSchema
);
