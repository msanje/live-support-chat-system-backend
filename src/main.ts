import express from "express";
import "dotenv/config";
import jwt from "jsonwebtoken";
import { LoginZodSchema, UserZodSchema } from "./types/zodTypes";
import bcrypt from "bcrypt";
import { User } from "./schema/mongoose";
import {
  LoginResponse,
  MeData,
  MeResponse,
  SignupResponse,
} from "./types/http/response";
import { LoginRequestBody, SignUpRequestBody } from "./types/http/request";
import { MongooseError } from "mongoose";

interface AuthTokenPayload extends jwt.JwtPayload {
  exp: number;
  email: string;
  iat: number;
}

const app = express();
const PORT = 3000;
const DB_URL = process.env.MONGODB_URL;
const secret = process.env.SECRET_KEY;

const saltRounds = 10;

app.use(express.json());

if (!DB_URL) {
  console.log("DB_URL doesn't exist");
}

app.post("/auth/signup", async (req, res) => {
  const body: SignUpRequestBody = req.body;
  const { name, email, password, role } = body;

  if (!name || !email || !password || !role) {
    const response: SignupResponse = {
      success: false,
      error: "Invalid signup input",
    };

    return res.status(400).send(response);
  }

  let supervisorId: string | undefined;

  if (role === "supervisor") {
    supervisorId = body.supervisorId;
  }

  try {
    UserZodSchema.parse({
      name,
      email,
      password,
      role,
      ...(supervisorId && { supervisorId }),
    });
  } catch (error) {
    const response: SignupResponse = {
      success: false,
      error: "Invalid signup data",
    };

    return res.status(400).json(response);
  }

  const hash_password = bcrypt.hashSync(
    password,
    bcrypt.genSaltSync(saltRounds),
  );

  const user = await User.create({
    name,
    email,
    password: hash_password,
    role,
    ...(supervisorId && { supervisorId }),
  });

  if (!user || !user.name || !user.email) {
    const response: SignupResponse = {
      success: false,
      error: "Unable to create user",
    };

    return res.status(500).json(response);
  }

  // ATHERE:
  const response: SignupResponse = {
    success: true,
    data: {
      _id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };

  res.json(response);
});

app.post("/auth/login", async (req, res) => {
  const body: LoginRequestBody = await req.body;

  const { email, password } = body;

  if (!email || !password) {
    throw new Error("email, password or role doesn't exist");
  }

  try {
    LoginZodSchema.parse({ email, password });
  } catch (error) {
    const response: LoginResponse = {
      success: false,
      error: "Invalid login data",
    };

    return res.status(400).json(response);
  }

  const user = await User.findOne({ email: email });

  if (!user || !user.password) {
    throw new Error("Invalid credentials");
  }

  const result = bcrypt.compareSync(password, user.password);

  if (!secret) {
    throw new Error("SECRET_KEY missing");
  }

  const jwt_token = jwt.sign(
    {
      exp: Math.floor(Date.now() / 1000) + 60 * 60,
      email,
    },
    secret,
  );

  const response: LoginResponse = {
    success: true,
    data: {
      token: jwt_token,
    },
  };

  if (result) {
    res.json(response);
  } else {
    res.status(404).send("User not round");
  }
});

app.get("/auth/me", async (req, res) => {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    const response: MeResponse = {
      success: false,
      error: "Unauthorized, token missing or invalid",
    };

    res.status(401).send(response);
    return;
  }

  if (!secret) {
    throw new Error("SECRET_KEY missing");
  }

  const token = authHeader.split(" ")[1];
  let decoded_jwt: jwt.JwtPayload;

  if (!token) {
    const response: MeResponse = {
      success: false,
      error: "Unauthorized, token missing or invalid",
    };

    return res.status(401).send(response);
  }

  try {
    const decoded = jwt.verify(token, secret);

    if (typeof decoded === "string") {
      throw new Error("Invalid token payload");
    }

    decoded_jwt = decoded;
  } catch (error) {
    return res.status(401).send("Invalid or expired token.");
  }

  const payload = decoded_jwt as AuthTokenPayload;

  if (!payload) {
    return res.status(401).send("Invalid or expired token.");
  }

  // ATHERE: All good so far.

  // VERIFY: is it safe to store email in the jwt_token
  const email = payload.email;

  const user = await User.findOne(
    { email: email },
    { _id: 1, name: 1, email: 1, role: 1 },
  );

  if (!user) {
    const response: MeResponse = {
      success: false,
      // FIX: Pass better string
      error: "User not found",
    };

    return res.status(401).send(response);
  }

  const meData: MeData = {
    _id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
  };

  const response: MeResponse = {
    success: true,
    data: meData,
  };

  return res.json(response);
});

app.post("/conversations", (req, res) => {
  res.send("");
});

app.post("/conversations/:id/assign", (req, res) => {
  res.send("");
});

app.get("/conversations/:id", (req, res) => {
  res.send();
});

app.get("/conversations/:id/close", (req, res) => {
  res.send();
});

app.get("/admin/analytics", (req, res) => {
  res.send("");
});

app.listen(PORT, () => {
  console.log(`App listening on port ${PORT}`);
});
