import mongoose from "mongoose";
import { DB_URL } from "./config/env";
import { User } from "./schema/mongoose";

export function isDatabaseReady(): boolean {
  return mongoose.connection.readyState === 1;
}

console.log("DB_URL: ", DB_URL);

export async function connectToDB() {
  await mongoose.connect(DB_URL!);
}

export async function deleteUser(email: string) {
  await User.deleteOne({
    email: email,
  });
}
