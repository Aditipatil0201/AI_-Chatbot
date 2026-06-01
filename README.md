# AI Powered ChatBot

This is a starter project for a real-time AI chatbot built with Node.js, Express, WebSockets, and a local Ollama model.

## Key Features

- Real-time chat using WebSockets
- NLP-based responses through a local Ollama model
- Multi-user conversation support with separate session IDs
- Customizable AI behavior using environment variables
- No OpenAI billing required for local development

## Folder Structure

```text
AI_Powered_ChatBot/
|-- public/
|   |-- app.js
|   |-- index.html
|   `-- styles.css
|-- src/
|   |-- services/
|   |   `-- chatService.js
|   |-- websocket/
|   |   `-- chatSocket.js
|   `-- server.js
|-- .env
|-- .env.example
|-- .gitignore
|-- package.json
|-- package-lock.json
`-- README.md
```

## Step-by-Step Setup

### 1. Install project dependencies

```bash
npm install
```

### 2. Install Ollama

Download Ollama from:

```text
https://ollama.com/download
```

### 3. Install MongoDB

Install MongoDB Community Server from:

```text
https://www.mongodb.com/try/download/community
```

Make sure the MongoDB service is running locally.

### 4. Pull a local model

```bash
ollama pull llama3.2
```

### 5. Configure environment variables

Create a `.env` file in the project root:

```env
PORT=3000
MONGODB_URI=mongodb://127.0.0.1:27017
MONGODB_DB=ai_powered_chatbot
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=llama3.2
OLLAMA_TEMPERATURE=0.7
AI_SYSTEM_PROMPT=You are a friendly AI assistant for a real-time web chat application.
```

### 6. Start Ollama

Make sure the Ollama app or service is running on your computer.

### 7. Start the chatbot server

```bash
npm run dev
```

Then open:

```text
http://localhost:3000
```

## How It Works

### Backend

- `src/server.js` starts the Express server and WebSocket server.
- `src/websocket/chatSocket.js` handles multiple client connections and stores chat history by `sessionId`.
- `src/services/chatService.js` sends conversation data to Ollama and returns the AI reply.

### Frontend

- `public/index.html` contains the chat UI.
- `public/app.js` opens a WebSocket connection and sends user messages instantly.
- `public/styles.css` styles the chatbot interface.

## Customizing AI Behavior

- `OLLAMA_MODEL` changes the local model
- `OLLAMA_TEMPERATURE` makes replies more focused or more creative
- `OLLAMA_BASE_URL` changes the Ollama server address
- `AI_SYSTEM_PROMPT` changes the chatbot personality and behavior

## Troubleshooting

### `Ollama request failed`

- Make sure Ollama is installed and running
- Run `ollama list` to confirm the model exists
- If needed, run `ollama pull llama3.2` again
- Verify `OLLAMA_BASE_URL` is `http://127.0.0.1:11434`

### Responses are slow

- Try a lightweight model such as `llama3.2`
- Close memory-heavy apps if your computer is low on RAM

## Next Improvements

- Save chat history in MongoDB
- Add login/signup for users
- Stream tokens for smoother replies
- Deploy with a hosted model endpoint later
