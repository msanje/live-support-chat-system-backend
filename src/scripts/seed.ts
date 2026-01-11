import { User, Conversation } from "../schema/mongoose";
import { connectToDB } from "../db";

async function seed() {
  // await mongoose.connect(process.env.MONGODB_URL!);
  await connectToDB();

  await Promise.all([User.deleteMany({}), Conversation.deleteMany({})]);

  // ---- USERS ----
  const admin = await User.create({
    name: "Admin",
    email: "admin@test.com",
    password: "password",
    role: "admin",
  });

  const supervisor1 = await User.create({
    name: "Supervisor One",
    email: "sup1@test.com",
    password: "password",
    role: "supervisor",
  });

  const supervisor2 = await User.create({
    name: "Supervisor Two",
    email: "sup2@test.com",
    password: "password",
    role: "supervisor",
  });

  const agents = await User.insertMany([
    {
      name: "Agent One",
      email: "agent1@test.com",
      password: "password",
      role: "agent",
      supervisorId: supervisor1._id,
    },
    {
      name: "Agent Two",
      email: "agent2@test.com",
      password: "password",
      role: "agent",
      supervisorId: supervisor1._id,
    },
    {
      name: "Agent Three",
      email: "agent3@test.com",
      password: "password",
      role: "agent",
      supervisorId: supervisor2._id,
    },
  ]);

  const candidates = await User.insertMany([
    {
      name: "Candidate One",
      email: "cand1@test.com",
      password: "password",
      role: "candidate",
    },
    {
      name: "Candidate Two",
      email: "cand2@test.com",
      password: "password",
      role: "candidate",
    },
    {
      name: "Candidate Three",
      email: "cand3@test.com",
      password: "password",
      role: "candidate",
    },
  ]);

  // ---- CONVERSATIONS (NO MESSAGES) ----
  await Conversation.insertMany([
    {
      candidateId: candidates[0]!._id,
      supervisorId: supervisor1._id,
      status: "open",
    },
    {
      candidateId: candidates[1]!._id,
      supervisorId: supervisor1._id,
      agentId: agents[0]!._id,
      status: "assigned",
    },
    {
      candidateId: candidates[2]!._id,
      supervisorId: supervisor2._id,
      agentId: agents[2]!._id,
      status: "assigned",
    },
  ]);

  console.log("Seed complete");
  process.exit(0);
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
