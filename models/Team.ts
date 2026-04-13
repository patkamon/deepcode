import mongoose, { Schema, type InferSchemaType } from "mongoose";

const teamMemberSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    role: {
      type: String,
      enum: ["admin", "user"] as const,
      required: true,
      default: "user",
    },
  },
  { _id: false }
);

const teamSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    members: {
      type: [teamMemberSchema],
      default: [],
    },
  },
  { timestamps: true }
);

teamSchema.index({ name: 1 });

export type TeamMember = {
  userId: mongoose.Types.ObjectId;
  role: "admin" | "user";
};

export type TeamDoc = InferSchemaType<typeof teamSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const Team =
  (mongoose.models.Team as mongoose.Model<TeamDoc>) ||
  mongoose.model<TeamDoc>("Team", teamSchema);
