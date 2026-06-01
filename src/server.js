import "dotenv/config";
import express from "express";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { attachChatSocket } from "./websocket/chatSocket.js";
import { createToken, verifyToken } from "./services/authTokens.js";
import {
  authenticateUser,
  createConversation,
  createUser,
  getUserById,
  listConversations,
  updateUserSettings
} from "./services/userStore.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
const server = http.createServer(app);
const port = Number(process.env.PORT || 3000);

app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "public")));

function asyncRoute(handler) {
  return async (request, response, next) => {
    try {
      await handler(request, response, next);
    } catch (error) {
      next(error);
    }
  };
}

async function requireUser(request, response, next) {
  const token = request.headers.authorization?.replace("Bearer ", "");
  const userId = verifyToken(token);

  if (!userId) {
    response.status(401).json({ error: "Authentication required." });
    return;
  }

  const user = await getUserById(userId);

  if (!user) {
    response.status(401).json({ error: "User not found." });
    return;
  }

  request.user = user;
  next();
}

app.get("/api/health", (_request, response) => {
  response.json({
    status: "ok",
    provider: "ollama",
    model: process.env.OLLAMA_MODEL || "llama3.2"
  });
});

app.post(
  "/api/auth/signup",
  asyncRoute(async (request, response) => {
    const user = await createUser(request.body);
    const token = createToken(user.id);
    response.status(201).json({ token, user });
  })
);

app.post(
  "/api/auth/login",
  asyncRoute(async (request, response) => {
    const user = await authenticateUser(
      request.body.email,
      request.body.password
    );
    const token = createToken(user.id);
    response.json({ token, user });
  })
);

app.get(
  "/api/me",
  requireUser,
  asyncRoute(async (request, response) => {
    response.json({ user: request.user });
  })
);

app.patch(
  "/api/me/settings",
  requireUser,
  asyncRoute(async (request, response) => {
    const user = await updateUserSettings(request.user.id, request.body);
    response.json({ user });
  })
);

app.get(
  "/api/conversations",
  requireUser,
  asyncRoute(async (request, response) => {
    const conversations = await listConversations(request.user.id);
    response.json({ conversations });
  })
);

app.post(
  "/api/conversations",
  requireUser,
  asyncRoute(async (request, response) => {
    const conversation = await createConversation(request.user.id);
    response.status(201).json({ conversation });
  })
);

app.use((error, _request, response, _next) => {
  response.status(400).json({
    error: error.message || "Something went wrong."
  });
});

attachChatSocket(server);

server.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});
