import { useEffect, useRef, useState } from 'react';
import { clearSession, sendMessage } from './api/chat';
import ChatInput from './components/ChatInput';
import MessageList from './components/MessageList';
import './App.css';

export default function App() {
  const [messages, setMessages] = useState([]);
  const [sessionId, setSessionId] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [statusText, setStatusText] = useState('');
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading, statusText]);

  async function handleSend(text) {
    const userMessage = { role: 'user', content: text };
    setMessages((prev) => [...prev, userMessage]);
    setIsLoading(true);
    setStatusText('Thinking...');

    try {
      const data = await sendMessage(text, sessionId);
      setSessionId(data.sessionId);

      if (data.searchedWeb) {
        setStatusText('Searched the web');
      }

      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: data.reply, searchedWeb: data.searchedWeb },
      ]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: `Error: ${error.message}`, isError: true },
      ]);
    } finally {
      setIsLoading(false);
      setStatusText('');
    }
  }

  async function handleNewChat() {
    if (sessionId) await clearSession(sessionId);
    setSessionId(null);
    setMessages([]);
    setStatusText('');
  }

  return (
    <div className="app">
      <header className="header">
        <h1>Sansu AI</h1>
        <button className="new-chat-btn" onClick={handleNewChat} disabled={isLoading}>
          New chat
        </button>
      </header>

      <main className="chat-area">
        {messages.length === 0 && !isLoading && (
          <div className="empty-state">
            <h2>How can I help you today?</h2>
            <p>Ask anything — I can answer from knowledge or search the web for latest info.</p>
          </div>
        )}

        <MessageList messages={messages} />
        {isLoading && (
          <div className="status-row">
            <div className="typing-indicator">
              <span />
              <span />
              <span />
            </div>
            {statusText && <span className="status-text">{statusText}</span>}
          </div>
        )}
        <div ref={messagesEndRef} />
      </main>

      <ChatInput onSend={handleSend} disabled={isLoading} />
    </div>
  );
}
