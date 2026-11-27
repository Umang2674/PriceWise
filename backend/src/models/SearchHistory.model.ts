import mongoose, { Document, Schema, Types } from "mongoose";

export interface ISearchFilters {
  category?: string;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
}

export interface ISearchHistory extends Document {
  userId?: Types.ObjectId;
  query: string;
  filters?: ISearchFilters;
  resultCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const searchHistorySchema = new Schema<ISearchHistory>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "Users",
    },
    query: {
      type: String,
      required: [true, "Search query is required"],
      trim: true,
      maxlength: 200,
    },
    filters: {
      category: { type: String, trim: true },
      brand: { type: String, trim: true },
      minPrice: { type: Number, min: 0 },
      maxPrice: { type: Number, min: 0 },
    },
    resultCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
    collection: "searchHistory",
  }
);

searchHistorySchema.index({ userId: 1, createdAt: -1 });
searchHistorySchema.index({ query: 1 });

export const SearchHistory = mongoose.model<ISearchHistory>(
  "SearchHistory",
  searchHistorySchema
);
