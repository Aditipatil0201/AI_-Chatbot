import { WebSocket, WebSocketServer } from "ws";
import { streamAiReply } from "../services/chatService.js";
import { verifyToken } from "../services/authTokens.js";
import {
  getConversation,
  getUserById,
  saveConversationMessage
} from "../services/userStore.js";

function sendJson(socket, payload) {
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(payload));
  }
}

export function attachChatSocket(server) {
  const wss = new WebSocketServer({ server });

  wss.on("connection", (socket) => {
    sendJson(socket, {
      type: "system",
      message: "Connected to AI chat server."
    });

    socket.on("message", async (rawMessage) => {
      try {
        const data = JSON.parse(rawMessage.toString());
        const sessionId = data.sessionId || crypto.randomUUID();
        const userId = verifyToken(data.token);
        const user = await getUserById(userId);
        const message = (data.message || "").trim();

        if (!user) {
          sendJson(socket, {
            type: "error",
            message: "Please log in before sending messages."
          });
          return;
        }

        if (!message) {
          sendJson(socket, {
            type: "error",
            message: "Message cannot be empty."
          });
          return;
        }

        await saveConversationMessage(user.id, sessionId, {
          role: "user",
          content: message
        });

        sendJson(socket, {
          type: "user",
          sessionId,
          message
        });

        const conversation = await getConversation(user.id, sessionId);
        const history = conversation.messages.map((item) => ({
          role: item.role,
          content: item.content
        }));
        let aiReply = "";

        sendJson(socket, {
          type: "assistant_start",
          sessionId
        });

        for await (const chunk of streamAiReply(history)) {
          aiReply += chunk;
          sendJson(socket, {
            type: "assistant_chunk",
            sessionId,
            message: chunk
          });
        }

        if (!aiReply.trim()) {
          throw new Error(
            "Ollama returned an empty response. Check the model output and configuration."
          );
        }

        await saveConversationMessage(user.id, sessionId, {
          role: "assistant",
          content: aiReply.trim()
        });

        sendJson(socket, {
          type: "assistant_end",
          sessionId,
          message: aiReply.trim()
        });
      } catch (error) {
        sendJson(socket, {
          type: "error",
          message: error.message || "Something went wrong while generating a reply."
        });
      }
    });
  });

  return wss;
}
