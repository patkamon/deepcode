import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { requireUserId } from "@/lib/session";
import { Team } from "@/models/Team";
import { User } from "@/models/User";

const createTeamSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
});

export async function GET() {
  const auth = await requireUserId();
  if (auth.error) return auth.error;

  await connectDB();
  const userObjectId = new mongoose.Types.ObjectId(auth.userId);

  const teams = await Team.find({ "members.userId": userObjectId })
    .populate("members.userId", "name email")
    .sort({ updatedAt: -1 })
    .lean();

  const payload = teams.map((t) => ({
    id: t._id.toString(),
    name: t.name,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
    members: (t.members as unknown as Array<{
      userId: { _id: mongoose.Types.ObjectId; name: string; email: string };
      role: "admin" | "user";
    }>).map((m) => ({
      userId: m.userId._id.toString(),
      name: m.userId.name,
      email: m.userId.email,
      role: m.role,
    })),
  }));

  return NextResponse.json({ teams: payload });
}

export async function POST(request: Request) {
  const auth = await requireUserId();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createTeamSchema.safeParse(body);
  if (!parsed.success) {
    const message = parsed.error.issues.map((i) => i.message).join(", ");
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const { name } = parsed.data;

  await connectDB();
  const userObjectId = new mongoose.Types.ObjectId(auth.userId);

  const team = await Team.create({
    name,
    members: [{ userId: userObjectId, role: "admin" }],
  });

  await User.updateOne(
    { _id: userObjectId },
    { $addToSet: { teams: team._id } }
  );

  return NextResponse.json(
    {
      team: {
        id: team._id.toString(),
        name: team.name,
        members: team.members.map((m) => ({
          userId: m.userId.toString(),
          role: m.role,
        })),
      },
    },
    { status: 201 }
  );
}
