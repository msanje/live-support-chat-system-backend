import { Error } from "./error";

export type Success = {
  success: true;
  data: Record<string, never>;
};

export type Response = Success | Error;
