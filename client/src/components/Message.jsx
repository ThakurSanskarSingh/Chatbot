export default function Message({ message }) {
  const isUser = message.role === 'user';

  return (
    <div className={`message-row ${isUser ? 'user' : 'assistant'}`}>
      <div className="avatar">{isUser ? 'You' : 'AI'}</div>
      <div className={`message-bubble ${message.isError ? 'error' : ''}`}>
        <div className="message-content">{message.content}</div>
        {message.searchedWeb && !isUser && (
          <div className="message-meta">Used web search</div>
        )}
      </div>
    </div>
  );
}
