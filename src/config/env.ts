import express, { type Application } from "express";
import "dotenv/config";

export const app: Application = express();
export const DB_URL = process.env.MONGODB_URL;

console.log("APPPPP: ", app);
