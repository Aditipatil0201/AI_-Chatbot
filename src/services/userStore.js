import crypto from "crypto";
import { MongoClient } from "mongodb";

const mongoUri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017";
const dbName = process.env.MONGODB_DB || "ai_powered_chatbot";

const defaultSettings = {
  displayName: "",
  theme: "system",
  accentColor: "teal"
};

let client;
let db;

async function getDb() {
  if (db) {
    return db;
  }

  client = new MongoClient(mongoUri);
  await client.connect();
  db = client.db(dbName);

  await db.collection("users").createIndex({ email: 1 }, { unique: true });
  await db.collection("conversations").createIndex({ userId: 1, id: 1 });
  await db.collection("conversations").createIndex({ userId: 1, updatedAt: -1 });

  return db;
}

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto
    .scryptSync(password, salt, 64)
    .toString("hex");

  return { salt, hash };
}

function verifyPassword(password, storedHash, salt) {
  const { hash } = hashPassword(password, salt);
  return crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(storedHash));
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    settings: {
      ...defaultSettings,
      ...user.settings,
      displayName: user.settings?.displayName || user.name
    }
  };
}

function publicConversation(conversation) {
  return {
    id: conversation.id,
    title: conversation.title,
    updatedAt: conversation.updatedAt,
    messages: conversation.messages || []
  };
}

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

export async function createUser({ name, email, password }) {
  const cleanName = String(name || "").trim();
  const cleanEmail = normalizeEmail(email);

  if (!cleanName || !cleanEmail || !password) {
    throw new Error("Name, email, and password are required.");
  }

  if (String(password).length < 6) {
    throw new Error("Password must be at least 6 characters.");
  }

  const database = await getDb();
  const existingUser = await database.collection("users").findOne({
    email: cleanEmail
  });

  if (existingUser) {
    throw new Error("An account with this email already exists.");
  }

  const user = {
    id: crypto.randomUUID(),
    name: cleanName,
    email: cleanEmail,
    passwordHash: hashPassword(password),
    settings: {
      ...defaultSettings,
      displayName: cleanName
    },
    createdAt: new Date().toISOString()
  };

  await database.collection("users").insertOne(user);
  return publicUser(user);
}

export async function authenticateUser(email, password) {
  const cleanEmail = normalizeEmail(email);
  const database = await getDb();
  const user = await database.collection("users").findOne({
    email: cleanEmail
  });

  if (!user || !verifyPassword(password || "", user.passwordHash.hash, user.passwordHash.salt)) {
    throw new Error("Invalid email or password.");
  }

  return publicUser(user);
}

export async function getUserById(userId) {
  if (!userId) {
    return null;
  }

  const database = await getDb();
  const user = await database.collection("users").findOne({ id: userId });
  return user ? publicUser(user) : null;
}

export async function updateUserSettings(userId, settings) {
  const database = await getDb();
  const user = await database.collection("users").findOne({ id: userId });

  if (!user) {
    throw new Error("User not found.");
  }

  const cleanName = String(settings?.displayName || user.name).trim();
  const nextSettings = {
    ...defaultSettings,
    ...user.settings,
    theme: settings?.theme || user.settings?.theme || defaultSettings.theme,
    accentColor:
      settings?.accentColor ||
      user.settings?.accentColor ||
      defaultSettings.accentColor,
    displayName: cleanName || user.name
  };
  const nextName = nextSettings.displayName;

  await database.collection("users").updateOne(
    { id: userId },
    {
      $set: {
        name: nextName,
        settings: nextSettings
      }
    }
  );

  return publicUser({
    ...user,
    name: nextName,
    settings: nextSettings
  });
}

export async function getConversation(userId, sessionId) {
  const database = await getDb();
  return database.collection("conversations").findOne({
    userId,
    id: sessionId
  });
}

export async function listConversations(userId) {
  const database = await getDb();
  const conversations = await database
    .collection("conversations")
    .find({ userId })
    .sort({ updatedAt: -1 })
    .toArray();

  return conversations.map(publicConversation);
}

export async function saveConversationMessage(userId, sessionId, message) {
  const database = await getDb();
  const now = new Date().toISOString();
  const storedMessage = {
    ...message,
    createdAt: now
  };
  const existingConversation = await getConversation(userId, sessionId);
  const firstUserMessage =
    message.role === "user"
      ? message
      : existingConversation?.messages?.find((item) => item.role === "user");
  const title = firstUserMessage?.content?.slice(0, 48) || "New conversation";

  await database.collection("conversations").updateOne(
    { userId, id: sessionId },
    {
      $setOnInsert: {
        id: sessionId,
        userId,
        createdAt: now
      },
      $set: {
        title,
        updatedAt: now
      },
      $push: {
        messages: storedMessage
      }
    },
    { upsert: true }
  );

  return getConversation(userId, sessionId);
}

export async function createConversation(userId) {
  const database = await getDb();
  const now = new Date().toISOString();
  const conversation = {
    id: crypto.randomUUID(),
    userId,
    title: "New conversation",
    messages: [],
    createdAt: now,
    updatedAt: now
  };

  await database.collection("conversations").insertOne(conversation);
  return conversation;
}
