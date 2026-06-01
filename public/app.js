const authScreen = document.querySelector("#auth-screen");
const authForm = document.querySelector("#auth-form");
const authMessage = document.querySelector("#auth-message");
const authSubmit = document.querySelector("#auth-submit");
const showLoginButton = document.querySelector("#show-login");
const showSignupButton = document.querySelector("#show-signup");
const nameField = document.querySelector("#name-field");
const nameInput = document.querySelector("#name-input");
const emailInput = document.querySelector("#email-input");
const passwordInput = document.querySelector("#password-input");

const chatMessages = document.querySelector("#chat-messages");
const chatForm = document.querySelector("#chat-form");
const messageInput = document.querySelector("#message-input");
const sendButton = chatForm.querySelector("button");
const connectionStatus = document.querySelector("#connection-status");
const newChatButton = document.querySelector("#new-chat-btn");
const logoutButton = document.querySelector("#logout-btn");
const profileName = document.querySelector("#profile-name");
const profileEmail = document.querySelector("#profile-email");
const displayNameInput = document.querySelector("#display-name-input");
const themeSelect = document.querySelector("#theme-select");
const accentSelect = document.querySelector("#accent-select");
const saveSettingsButton = document.querySelector("#save-settings-btn");
const settingsMessage = document.querySelector("#settings-message");
const themeToggleButton = document.querySelector("#theme-toggle-btn");
const conversationList = document.querySelector("#conversation-list");

let authMode = "login";
let token = localStorage.getItem("chatbot_token");
let currentUser = null;
let sessionId = crypto.randomUUID();
let conversations = [];
let socket;
let audioCtx;
let streamingAssistantContent = null;
let isGenerating = false;

function setAuthMode(mode) {
  authMode = mode;
  const isSignup = mode === "signup";
  nameField.style.display = isSignup ? "grid" : "none";
  nameInput.required = isSignup;
  authSubmit.textContent = isSignup ? "Create Account" : "Login";
  showLoginButton.classList.toggle("active", !isSignup);
  showSignupButton.classList.toggle("active", isSignup);
  authMessage.textContent = "";
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers
    }
  });
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Request failed.");
  }

  return data;
}

function applyTheme(settings = {}) {
  const theme = settings.theme || "system";
  const accentColor = settings.accentColor || "teal";
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.accent = accentColor;
  themeSelect.value = theme;
  accentSelect.value = accentColor;
}

function unlockApp() {
  document.body.classList.remove("locked");
  authScreen.setAttribute("aria-hidden", "true");
}

function lockApp() {
  document.body.classList.add("locked");
  authScreen.removeAttribute("aria-hidden");
}

function renderProfile() {
  profileName.textContent =
    currentUser.settings?.displayName || currentUser.name || "User";
  profileEmail.textContent = currentUser.email;
  displayNameInput.value = currentUser.settings?.displayName || currentUser.name;
  applyTheme(currentUser.settings);
}

function formatTime(date) {
  return new Date(date).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit"
  });
}

function formatDate(date) {
  return new Date(date).toLocaleDateString([], {
    month: "short",
    day: "numeric"
  });
}

function getAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }

  return audioCtx;
}

function playSound(type) {
  const context = getAudioContext();
  const oscillator = context.createOscillator();
  const gainNode = context.createGain();

  oscillator.connect(gainNode);
  gainNode.connect(context.destination);

  if (type === "send") {
    oscillator.frequency.setValueAtTime(800, context.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(
      400,
      context.currentTime + 0.1
    );
    gainNode.gain.setValueAtTime(0.1, context.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, context.currentTime + 0.1);
    oscillator.start(context.currentTime);
    oscillator.stop(context.currentTime + 0.1);
  }

  if (type === "receive") {
    oscillator.frequency.setValueAtTime(400, context.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(
      600,
      context.currentTime + 0.15
    );
    gainNode.gain.setValueAtTime(0.1, context.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, context.currentTime + 0.15);
    oscillator.start(context.currentTime);
    oscillator.stop(context.currentTime + 0.15);
  }
}

function addMessage(type, text, createdAt = new Date()) {
  const element = document.createElement("article");
  element.className = `message ${type}`;

  const content = document.createElement("div");
  content.className = "message-content";
  content.textContent = text;

  const timestamp = document.createElement("span");
  timestamp.className = "message-time";
  timestamp.textContent = formatTime(createdAt);

  element.appendChild(content);
  element.appendChild(timestamp);
  chatMessages.appendChild(element);
  chatMessages.scrollTop = chatMessages.scrollHeight;

  return content;
}

function setComposerBusy(isBusy) {
  isGenerating = isBusy;
  messageInput.disabled = isBusy;
  sendButton.disabled = isBusy;

  if (!isBusy) {
    messageInput.focus();
  }
}

function appendStreamingMessage(text) {
  if (!streamingAssistantContent) {
    streamingAssistantContent = addMessage("assistant", "");
  }

  streamingAssistantContent.textContent += text;
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function loadConversation(conversation) {
  sessionId = conversation.id;
  chatMessages.innerHTML = "";

  if (!conversation.messages.length) {
    addMessage("system", "New conversation started.");
  }

  conversation.messages.forEach((message) => {
    addMessage(message.role, message.content, message.createdAt);
  });

  renderConversations();
}

function renderConversations() {
  conversationList.innerHTML = "";

  if (!conversations.length) {
    const empty = document.createElement("p");
    empty.className = "form-message";
    empty.textContent = "No saved conversations yet.";
    conversationList.appendChild(empty);
    return;
  }

  conversations.forEach((conversation) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "conversation-item";
    button.classList.toggle("active", conversation.id === sessionId);

    const title = document.createElement("strong");
    title.textContent = conversation.title || "New conversation";

    const meta = document.createElement("span");
    meta.textContent = `${formatDate(conversation.updatedAt)} · ${conversation.messages.length} messages`;

    button.appendChild(title);
    button.appendChild(meta);
    button.addEventListener("click", () => loadConversation(conversation));
    conversationList.appendChild(button);
  });
}

async function refreshConversations() {
  const data = await api("/api/conversations");
  conversations = data.conversations;
  renderConversations();
}

function connectSocket() {
  if (socket) {
    socket.close();
  }

  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  socket = new WebSocket(`${protocol}//${window.location.host}`);

  socket.addEventListener("open", () => {
    connectionStatus.textContent = "Connected";
  });

  socket.addEventListener("close", () => {
    connectionStatus.textContent = "Disconnected";
  });

  socket.addEventListener("message", async (event) => {
    const payload = JSON.parse(event.data);

    if (payload.type === "system") {
      return;
    }

    if (payload.sessionId && payload.sessionId !== sessionId) {
      return;
    }

    if (payload.type === "assistant_start") {
      setComposerBusy(true);
      streamingAssistantContent = addMessage("assistant", "");
      return;
    }

    if (payload.type === "assistant_chunk") {
      appendStreamingMessage(payload.message || "");
      return;
    }

    if (payload.type === "assistant_end") {
      if (streamingAssistantContent) {
        streamingAssistantContent.textContent = payload.message;
      }

      streamingAssistantContent = null;
      setComposerBusy(false);
      playSound("receive");
      await refreshConversations();
      return;
    }

    if (payload.type === "assistant" || payload.type === "error") {
      addMessage(payload.type, payload.message);

      if (payload.type === "assistant") {
        playSound("receive");
        await refreshConversations();
      }

      if (payload.type === "error") {
        streamingAssistantContent = null;
        setComposerBusy(false);
      }
    }
  });
}

async function startSession(authData) {
  token = authData.token;
  currentUser = authData.user;
  localStorage.setItem("chatbot_token", token);
  unlockApp();
  renderProfile();
  connectSocket();
  await refreshConversations();
  chatMessages.innerHTML = "";
  addMessage("system", "You are connected. Start chatting with the AI.");
  messageInput.focus();
}

async function restoreSession() {
  if (!token) {
    lockApp();
    return;
  }

  try {
    const data = await api("/api/me");
    currentUser = data.user;
    unlockApp();
    renderProfile();
    connectSocket();
    await refreshConversations();
    addMessage("system", "Welcome back. Pick a chat or start a new one.");
  } catch {
    localStorage.removeItem("chatbot_token");
    token = null;
    lockApp();
  }
}

authForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  authMessage.textContent = "";

  try {
    const body = {
      email: emailInput.value.trim(),
      password: passwordInput.value
    };

    if (authMode === "signup") {
      body.name = nameInput.value.trim();
    }

    const authData = await api(`/api/auth/${authMode}`, {
      method: "POST",
      body: JSON.stringify(body)
    });

    authForm.reset();
    await startSession(authData);
  } catch (error) {
    authMessage.textContent = error.message;
  }
});

chatForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const message = messageInput.value.trim();

  if (!message || isGenerating || socket.readyState !== WebSocket.OPEN) {
    return;
  }

  addMessage("user", message);
  playSound("send");
  setComposerBusy(true);

  socket.send(
    JSON.stringify({
      token,
      sessionId,
      message
    })
  );

  messageInput.value = "";
  messageInput.focus();
});

newChatButton.addEventListener("click", async () => {
  const data = await api("/api/conversations", {
    method: "POST",
    body: JSON.stringify({})
  });
  conversations = [data.conversation, ...conversations];
  loadConversation(data.conversation);
});

saveSettingsButton.addEventListener("click", async () => {
  settingsMessage.textContent = "";

  try {
    const data = await api("/api/me/settings", {
      method: "PATCH",
      body: JSON.stringify({
        displayName: displayNameInput.value.trim(),
        theme: themeSelect.value,
        accentColor: accentSelect.value
      })
    });
    currentUser = data.user;
    renderProfile();
    settingsMessage.textContent = "Settings saved.";
  } catch (error) {
    settingsMessage.textContent = error.message;
  }
});

themeSelect.addEventListener("change", () => {
  applyTheme({
    ...currentUser?.settings,
    theme: themeSelect.value,
    accentColor: accentSelect.value
  });
});

accentSelect.addEventListener("change", () => {
  applyTheme({
    ...currentUser?.settings,
    theme: themeSelect.value,
    accentColor: accentSelect.value
  });
});

themeToggleButton.addEventListener("click", () => {
  const nextTheme = themeSelect.value === "dark" ? "light" : "dark";
  themeSelect.value = nextTheme;
  applyTheme({
    ...currentUser?.settings,
    theme: nextTheme,
    accentColor: accentSelect.value
  });
});

logoutButton.addEventListener("click", () => {
  localStorage.removeItem("chatbot_token");
  token = null;
  currentUser = null;
  conversations = [];
  chatMessages.innerHTML = "";

  if (socket) {
    socket.close();
  }

  lockApp();
});

showLoginButton.addEventListener("click", () => setAuthMode("login"));
showSignupButton.addEventListener("click", () => setAuthMode("signup"));

setAuthMode("login");
lockApp();
restoreSession();
