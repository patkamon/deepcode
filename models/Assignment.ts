import mongoose, { Schema, type InferSchemaType } from "mongoose";

const problemSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true },
    difficulty: {
      type: String,
      enum: ["easy", "medium", "hard"] as const,
      required: true,
    },
    url: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const assignmentSchema = new Schema(
  {
    teamId: {
      type: Schema.Types.ObjectId,
      ref: "Team",
      required: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    problem: { type: problemSchema, required: true },
    assignedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    deadline: { type: Date, required: true },
    completed: { type: Boolean, required: true, default: false },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

assignmentSchema.index({ userId: 1, completed: 1 });
assignmentSchema.index({ teamId: 1 });
assignmentSchema.index({ deadline: 1 });

export type AssignmentProblem = {
  title: string;
  slug: string;
  difficulty: "easy" | "medium" | "hard";
  url: string;
};

export type AssignmentDoc = InferSchemaType<typeof assignmentSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const Assignment =
  (mongoose.models.Assignment as mongoose.Model<AssignmentDoc>) ||
  mongoose.model<AssignmentDoc>("Assignment", assignmentSchema);
