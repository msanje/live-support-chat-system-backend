import mongoose from "mongoose";
import { DB_URL } from "./main";

export function isDatabaseReady(): boolean {
  return mongoose.connection.readyState === 1;
}

export async function connectToDB() {
  await mongoose.connect(DB_URL!);
}
