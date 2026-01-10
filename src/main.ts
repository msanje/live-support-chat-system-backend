import express, { response } from "express";
import "dotenv/config";
import jwt from "jsonwebtoken";
import { LoginZodSchema, SignupZodSchema } from "./types/zodTypes";
import bcrypt from "bcrypt";
import { Conversation, User } from "./schema/mongoose";
import {
  AnalyticsData,
  ConversationData,
  ConversationResponse,
  LoginResponse,
  MeData,
  MeResponse,
  Role,
  SignupResponse,
} from "./types/http/response";
import { LoginRequestBody, SignUpRequestBody } from "./types/http/request";
import { connectToDB } from "./db";
import { getTotalAgents, getTotalConversations } from "./helpers";
import http from "http";
import { WebSocketServer, WebSocket } from "ws";
import { parse } from "url";
import { ConversationMsgs } from "./types/conversationMessage";
import { handleMessage } from "./handler/handleMessage";
import { object } from "zod";

interface AuthTokenPayload extends jwt.JwtPayload {
  exp: number;
  email: string;
  iat: number;
}

const app = express();
const PORT = 3000;
export const DB_URL = process.env.MONGODB_URL;
const secret = process.env.SECRET_KEY;
const server = http.createServer(app);
const saltRounds = 10;

app.use(express.json());

if (!DB_URL) {
  console.log("DB_URL doesn't exist");
}

connectToDB();

app.get("/", (req, res) => {
  res.send("Hello HTTP");
});

const wss = new WebSocketServer({ server });

wss.on("connection", async (ws: WebSocket, req) => {
  if (!req.url) {
    ws.close(1008, "Missing URL");
    return;
  }

  const { query } = parse(req.url, true);
  const token = query.token as string;

  if (!token) {
    ws.close(1008, "Invalid or expired token.");
    return;
  }

  if (!secret) {
    throw new Error("SECRET_KEY missing");
  }

  let decoded_jwt: jwt.JwtPayload;

  try {
    const decoded = jwt.verify(token, secret);

    if (typeof decoded === "string") {
      throw new Error("Invalid token payload");
    }

    decoded_jwt = decoded;
  } catch (error) {
    ws.close(1008, "Invalid or expired token.");
    return;
  }

  const payload = decoded_jwt as AuthTokenPayload;

  if (!payload) {
    ws.close(1008, "Invalid or expired token.");
    return;
  }

  const email = payload.email;

  const user = await User.findOne(
    { email: email },
    { _id: 1, name: 1, email: 1, role: 1 },
  );

  if (!user) {
    ws.close(1008, "User not found");
    return;
  }

  const userId = user._id.toString();
  const role = user.role;

  ws.user = {
    userId: userId,
    role: role,
  };

  const field =
    role === "supervisor"
      ? "supervisorId"
      : role === "agent"
        ? "agentId"
        : "candidateId";

  // const conversations = await Conversation.find({
  //   [field]: userId,
  // });

  const conversations = await Conversation.find({});

  // rooms this socket has joined
  ws.rooms = new Set();

  const rooms: Record<string, Set<WebSocket>> = {};

  const conversationMessages: ConversationMsgs = {};

  // SOTP:

  conversations.map((conversation) => {
    rooms[`conversation:${conversation._id.toString()}`] = new Set();
  });

  ws.onmessage = async (event) => {
    const msg = JSON.parse(event.data as string);

    if (!ws.user?.userId) {
      return;
    }

    // NOTE: JOIN_CONVERSATION Works for now
    if (msg.event === "JOIN_CONVERSATION") {
      if (role === "candidate") {
        const candidateId = ws.user.userId;
        const conversationId = msg.data.conversationId;

        // VERIFY: Which one is the right method.
        // NOTE: Each candidate can only hold one (active/assigned) conversation
        const conversation = await Conversation.findOne({
          candidateId: candidateId,
        });

        console.log("conversation: ", conversation);

        if (
          conversation !== null &&
          conversation !== undefined &&
          conversation[field] !== null &&
          conversation[field] !== undefined
        ) {
          if (conversation) {
            const key = `conversation:${conversationId.toString()}`;

            // create room if not exists
            rooms[key] ??= new Set();
            rooms[key].add(ws);

            console.log("BEFORE rooms: ", rooms);

            rooms[key]?.forEach((socket) => {
              socket.send(JSON.stringify(msg));
            });

            console.log("AFTER rooms: ", rooms);

            conversationMessages[conversation._id.toString()]?.push(msg);

            const response = {
              event: "JOINED_CONVERSATION",
              data: {
                conversationId: conversationId,
                status: "assigned",
              },
            };

            ws.send(JSON.stringify(response));
          } else {
            const errorMsg = {
              event: "ERROR",
              data: {
                message: "Not allowed to access this conversation",
              },
            };

            ws.send(JSON.stringify(errorMsg));
          }
        }
      } else if (role === "agent") {
        const agentId = ws.user.userId;
        const conversationId = msg.data.conversationId;

        const conversation = conversations.find(
          (conv) => conv._id.toString() === conversationId,
        );

        console.log("conversation: ", conversation);

        const assigned = conversation?.agentId?.toString() === agentId;

        console.log(conversation?.agentId?.toString());
        console.log(agentId);

        console.log("assigned: ", assigned);

        if (assigned) {
          const updatedConversation = await Conversation.findOneAndUpdate(
            {
              _id: conversationId,
            },
            {
              status: "assigned",
            },
            { new: true },
          );

          if (!updatedConversation) {
            const errorMsg = {
              event: "ERROR",
              data: {
                message: "Status update failed",
              },
            };

            ws.send(JSON.stringify(errorMsg));
            return;
          }

          const response = {
            event: "JOINED_CONVERSATION",
            data: {
              conversationId: updatedConversation._id.toString(),
              status: updatedConversation.status,
            },
          };

          ws.send(JSON.stringify(response));
        } else {
          const errorMsg = {
            event: "ERROR",
            message: "Not allowed to access this conversation",
            data: {},
          };

          ws.send(JSON.stringify(errorMsg));
        }
      } else {
        const errorMsg = {
          success: false,
          error: "Forbidden, insufficient permissions",
        };

        ws.send(JSON.stringify(errorMsg));
      }
    } else if (msg.event === "SEND_MESSAGE") {
      if (role === "candidate") {
        const candidateId = ws.user.userId;
        const conversationId = msg.data.conversationId;
        const content = msg.data.content;

        const [socket] = Object.values(rooms)[0]!;
        // Object.values(rooms).map((room) => {
        //   // console.log("room: ", room);
        //   // console.log("typeof room: ", typeof room);
        //   // console.log("room instance of Set: ", room instanceof Set);
        //
        //   // const [socket] = room;
        //   // candidate is only going to have room
        //   // const socket = [...room][0];
        //   [socket] = room;
        //
        //   console.log(
        //     "socket instance of Websocket: ",
        //     socket instanceof WebSocket,
        //   );
        // });

        if (socket) {
          // THERE:
          const message = {
            senderId: ws.user.userId,
            senderRole: ws.user.role,
            content: content,
            createdAt: new Date().toISOString(),
          };

          if (message === undefined) {
            return;
          }

          // conversationMessages?.push(message);
        }

        // rooms.map((room) => {
        //   room[`conversation:${conversationId}`].send(msg);
        // });

        const conversation = conversations.find(
          (conv) => conv._id.toString() === conversationId,
        );

        const key = `conversation:${conversationId.toString()}`;

        // conversationMessages[conversation._id.toString()]?.push(msg);

        // Q: Is this conversation the right way to check ownership ?
        if (
          conversation !== null &&
          conversation !== undefined &&
          conversation[field] !== null &&
          conversation[field] !== undefined
        ) {
          if (conversation && conversation[field]._id.toString() === userId) {
            const key = `conversation:${conversationId.toString()}`;

            // create room if not exists
            rooms[key] ??= new Set();
            rooms[key].add(ws);

            rooms[key]?.forEach((socket) => {
              socket.send(JSON.stringify(msg));
            });

            conversationMessages[conversation._id.toString()]?.push(msg);
          } else {
            const errorMsg = {
              event: "ERROR",
              data: {
                message: "Not allowed to access this conversation",
              },
            };

            ws.send(JSON.stringify(errorMsg));
          }
        }
      } else if (role === "agent") {
        const agentId = ws.user.userId;
        const conversationId = msg.data.conversationId;
        const content = msg.data.content;

        // Verify socket has joined the room

        console.log("hello from SEND_MESSAGE");
        // Array of string
        // keys:  [ 'conversation:6960d70b56ebce8f89f2c160' ]
        console.log("keys: ", Object.keys(rooms));
        // values:  [ Set(0) {} ]
        console.log("values: ", Object.values(rooms));

        // THERE:
        const message = {
          senderId: ws.user.userId,
          senderRole: ws.user.role,
          content: content,
          createdAt: new Date().toISOString(),
        };

        const messageArr = [];
        messageArr.push(message);

        // rooms.map((room) => {
        //   room[`conversation:${conversationId}`].send(msg);
        // });

        const conversation = conversations.find(
          (conv) => conv._id.toString() === conversationId,
        );

        const key = `conversation:${conversationId.toString()}`;

        // conversationMessages[conversation._id.toString()]?.push(msg);

        // Q: Is this conversation the right way to check ownership ?
        if (
          conversation !== null &&
          conversation !== undefined &&
          conversation[field] !== null &&
          conversation[field] !== undefined
        ) {
          if (conversation && conversation[field]._id.toString() === userId) {
            const key = `conversation:${conversationId.toString()}`;

            // create room if not exists
            rooms[key] ??= new Set();
            rooms[key].add(ws);

            rooms[key]?.forEach((socket) => {
              socket.send(JSON.stringify(msg));
            });

            conversationMessages[conversation._id.toString()]?.push(msg);
          } else {
            const errorMsg = {
              event: "ERROR",
              data: {
                message: "Not allowed to access this conversation",
              },
            };

            ws.send(JSON.stringify(errorMsg));
          }
        }
      } else {
        const errorMsg = {
          success: false,
          error: "Forbidden, insufficient permissions",
        };

        ws.send(JSON.stringify(errorMsg));
      }
    } else if (msg.event === "LEAVE_CONVERSATION") {
      // Q: What's supposed to be happening here and how ?
    } else if (msg.event === "CLOSE_CONVERSATION") {
      // Q: What's supposed to be happening here and how ?
    } else if (msg.event === "NEW_MESSAGE") {
      // Q: What's supposed to be happening here and how ?
    }
  };

  ws.send("Hello WS");
});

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

  if (role === "agent") {
    supervisorId = body.supervisorId;
  }

  try {
    SignupZodSchema.parse({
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

  try {
    const exists = !!(await User.findOne({
      $or: [{ name }, { email }],
    }));

    if (exists) {
      return res.status(409).json({
        success: "false",
        error: "Email or name already exists",
      });
    }

    // FIX: Without supervisorId in the db should not be able to create agent user for role agent.
    let user;

    if (role === "agent") {
      if (!supervisorId) {
        const response = {
          success: false,
          error: "supervisorId required",
        };

        return res.status(400).json(response);
      }

      const exists = !!(await User.findOne({
        _id: supervisorId,
      }));

      console.log("exists: ", exists);

      if (!exists) {
        return res.status(404).json({
          success: false,
          error: "Supervisor not found",
        });
      }

      user = await User.create({
        name,
        email,
        password: hash_password,
        role,
        supervisorId: supervisorId,
      });
    } else {
      user = await User.create({
        name,
        email,
        password: hash_password,
        role,
      });
    }

    if (!user || !user.name || !user.email) {
      const response: SignupResponse = {
        success: false,
        error: "Unable to create user",
      };

      return res.status(500).json(response);
    }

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
  } catch (error) {
    console.error("DB error: ", error);

    return res.status(500).send({
      success: false,
      // error: "Database operation failed",
      error: error,
    });
  }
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
      userId: user._id.toString(),
      role: user.role,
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

  const userId = payload.userId;

  const user = await User.findOne(
    { _id: userId },
    { _id: 1, name: 1, email: 1, role: 1 },
  );

  if (!user) {
    const response: MeResponse = {
      success: false,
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

app.post("/conversations", async (req, res) => {
  // VERIFY: Let's assume that we are also going to get the candidateId is also going to come from the body.
  // Because it's made required in the model schema
  const { candidateId, supervisorId } = req.body;

  if (!candidateId || !supervisorId) {
    const response: ConversationResponse = {
      success: false,
      error: "candidateId or supervisorId is missing",
    };

    return res.status(400).send(response);
  }

  const exists = !!(await Conversation.exists({
    candidateId: candidateId,
  }));

  if (!exists) {
    const conversation = await Conversation.create({
      candidateId: candidateId,
      supervisorId,
      status: "open",
    });

    if (!conversation || !conversation.supervisorId) {
      const response: SignupResponse = {
        success: false,
        error: "Unable to create conversation",
      };

      return res.status(500).json(response);
    }

    const conversationData: ConversationData = {
      _id: conversation._id.toString(),
      status: conversation.status,
      supervisorId: conversation.supervisorId.toString(),
    };

    const response: ConversationResponse = {
      success: true,
      data: conversationData,
    };

    res.send(response);
  } else {
    return res.status(409).send({
      success: false,
      error: "Candidate already has an active conversation",
    });
  }
});

app.post("/conversations/:id/assign", async (req, res) => {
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

  const userId = payload.userId;
  const role = payload.role;

  const obj = req.params;
  const conversationId = obj.id;
  const { agentId } = req.body;

  if (role === "supervisor") {
    try {
      const conversation = await Conversation.findOne({
        _id: conversationId,
      });

      if (!conversation) {
        const response = {
          success: false,
          error: "Conversation not found",
        };

        return res.status(400).send(response);
      }
    } catch (error) {
      console.error("DB error: ", error);

      return res.status(500).send({
        success: false,
        error: "Database operation failed",
      });
    }

    const agent = await User.findOne({
      _id: agentId,
    });

    if (agent?.supervisorId !== userId) {
      const response = {
        success: false,
        error: "Agent doesn't belong to you",
      };

      // ATHERE:
      return res.status(403).json(response);
    }

    // NOTE: The statement from BUSINESS RULES for this endpoint doesn't make sense.
    // Supervisor can reassign conversations even if already assigned else return 403 with “cannot assign agent”
    // VERIFY: This is business rule needs to be verified
    // Where would "cannot assign agent" be used ?
    const updatedConversation = await Conversation.findOneAndUpdate(
      {
        _id: conversationId,
      },
      {
        agentId: agentId,
      },
      { new: true },
    );

    if (
      !updatedConversation ||
      !updatedConversation.agentId ||
      !updatedConversation.supervisorId
    ) {
      const response = {
        success: false,
        error: "Failed to update",
      };

      return res.status(400).send(response);
    }

    const responseData = {
      conversationId: updatedConversation.id.toString(),
      agentId: updatedConversation.agentId,
      supervisorId: updatedConversation.supervisorId,
    };

    const response = {
      success: true,
      data: responseData,
    };

    return res.send(response);
  } else {
    const response = {
      success: false,
      error: "Unauthorized, token missing or invalid",
    };

    res.status(403).json(response);
  }
});

app.get("/conversations/:id", async (req, res) => {
  // Q: How to get the role of the user here ?
  // Get the user info from the Autherization Bearer Token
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

  const obj = req.params;
  const conversationId = obj.id;

  const userId = payload.userId;
  const role = payload.role;

  const getField = (role: Role) => {
    const field =
      role === "supervisor"
        ? "supervisorId"
        : role === "agent"
          ? "agentId"
          : role === "admin"
            ? "adminId"
            : "candidateId";

    return field;
  };

  if (role === "admin") {
    const conversation = await Conversation.findOne({
      _id: conversationId,
    });

    if (conversation) {
      res.send(conversation);
    } else {
      res.send([]);
    }
  } else {
    const conversation = await Conversation.findOne({
      _id: conversationId,
      [getField(role)]: userId,
    });

    if (conversation) {
      res.send(conversation);
    } else {
      res.send([]);
    }
  }
});

app.get("/conversations/:id/close", async (req, res) => {
  const obj = req.params;
  const conversationId = obj.id;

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

  const role = payload.role;

  // TODO:
  // NOTE: Admin and supervisor only
  // - Admin can close all the conversation
  // - Conversation status must be "open" before closing return 400 if status mismatch
  // - This is the case if agent didn't join the chat

  console.log("role: ", role);
  console.log("Allowed roles: ", "ADMIN & SUPERVISOR");

  if (role !== "admin" && role !== "supervisor") {
    const response = {
      success: false,
      error: "Forbidden, insufficient permissions",
    };

    return res.status(403).json(response);
  }

  try {
    const conversation = await Conversation.findOne({
      _id: conversationId,
    });

    if (conversation?.status === "closed") {
      const response = {
        success: false,
        error: "Conversation already closed",
      };

      return res.status(400).json(response);
    }

    const updatedConversation = await Conversation.findOneAndUpdate(
      {
        _id: conversationId,
      },
      {
        status: "closed",
      },
      {
        new: true,
      },
    );

    if (!updatedConversation) {
      throw new Error("Close failed");
    }

    // FIX: First request returns status open. second returns closed
    const response = {
      success: true,
      data: {
        conversationId: updatedConversation._id,
        status: updatedConversation.status,
      },
    };

    return res.status(200).json(response);
  } catch (error) {
    const response = {
      success: false,
      error: "Failed to close the conversation",
    };

    return res.send(response);
  }
});

app.get("/admin/analytics", async (req, res) => {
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

  const role = payload.role;

  if (role !== "admin") {
    const response = {
      success: false,
      error: "Forbidden, insufficient permissions",
    };

    return res.status(403).json(response);
  }

  const superVisors = await User.find({
    role: "supervisor",
  });

  if (superVisors.length === 0) {
    const response = {
      success: false,
      error: "Supervisor not found",
    };

    return res.status(404).json(response);
  }

  const agents = await User.find({
    role: "agent",
  });

  if (agents.length === 0) {
    const response = {
      success: false,
      error: "Agent not found",
    };

    return res.status(404).json(response);
  }

  const conversations = await Conversation.find();

  if (conversations.length === 0) {
    const response = {
      success: false,
      error: "Conversation not found",
    };

    return res.status(404).json(response);
  }

  const analyticsData: AnalyticsData[] = [];

  superVisors.map((supervisor) => {
    analyticsData.push({
      supervisorId: supervisor._id.toString(),
      supervisorName: supervisor.name,
      agents: getTotalAgents(agents, supervisor._id.toString()),
      conversationsHandled: getTotalConversations(
        conversations,
        supervisor._id.toString(),
      ),
    });
  });

  const response = {
    success: true,
    data: analyticsData,
  };

  res.json(response);
});

server.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
