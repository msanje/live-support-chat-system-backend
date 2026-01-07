export type Role = "admin" | "agent" | "candidate" | "supervisor";

export type ErrorResponse = {
  success: false;
  error: string;
};

export type SuccessResponse<T> = {
  success: true;
  data: T;
};

export type Response<T> = SuccessResponse<T> | ErrorResponse;

type SignupData = {
  _id: string;
  name: string;
  email: string;
  role: string;
};

type LoginData = {
  token: string;
};

export type MeData = {
  _id: string;
  name: string;
  email: string;
  role: Role;
};

export type SignupResponse = Response<SignupData>;

export type LoginResponse = Response<LoginData>;

export type MeResponse = Response<MeData>;
