import mongoose, { Document, Schema, Types } from "mongoose";

export type CollectionJobType =
  | "scheduled_sync"
  | "on_demand_search"
  | "variant_refresh";

export type CollectionJobStatus =
  | "queued"
  | "running"
  | "completed"
  | "partial"
  | "failed";

export interface ICollectionJob extends Document {
  retailerId: Types.ObjectId;
  jobType: CollectionJobType;
  queryOrTarget?: string;
  status: CollectionJobStatus;
  itemsFetched: number;
  itemsUpdated: number;
  attemptCount: number;
  durationMs?: number;
  errorMessage?: string;
  startedAt?: Date;
  finishedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const collectionJobSchema = new Schema<ICollectionJob>(
  {
    retailerId: {
      type: Schema.Types.ObjectId,
      ref: "Retailers",
      required: [true, "retailerId is required"],
    },
    jobType: {
      type: String,
      enum: ["scheduled_sync", "on_demand_search", "variant_refresh"],
      required: true,
    },
    queryOrTarget: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      enum: ["queued", "running", "completed", "partial", "failed"],
      default: "queued",
    },
    itemsFetched: {
      type: Number,
      default: 0,
      min: 0,
    },
    itemsUpdated: {
      type: Number,
      default: 0,
      min: 0,
    },
    attemptCount: {
      type: Number,
      default: 1,
      min: 1,
    },
    durationMs: {
      type: Number,
      min: 0,
    },
    errorMessage: {
      type: String,
      trim: true,
    },
    startedAt: {
      type: Date,
    },
    finishedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
    collection: "collectionJobs",
  }
);

collectionJobSchema.index({ status: 1, createdAt: -1 });
collectionJobSchema.index({ retailerId: 1, createdAt: -1 });

export const CollectionJob = mongoose.model<ICollectionJob>(
  "CollectionJobs",
  collectionJobSchema
);
