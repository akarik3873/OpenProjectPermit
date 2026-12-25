import { useState } from 'react';

function ChatBox({ onExtractInfo, loading }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');

  const handleSend = () => {
    if (!input.trim()) return;

    setMessages([...messages, { role: 'user', content: input }]);
    setInput('');
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleExtract = () => {
    const chatText = messages
      .filter((m) => m.role === 'user')
      .map((m) => m.content)
      .join('\n');
    onExtractInfo(chatText);
  };

  const handleClear = () => {
    setMessages([]);
    setInput('');
  };

  return (
    <div className="chat-box">
      <div className="chat-header">
        <h3>Project Information Chat</h3>
        <p className="chat-subtitle">
          Type information about your project and click "Fill Forms" to automatically populate permit forms
        </p>
      </div>

      <div className="chat-messages">
        {messages.length === 0 ? (
          <div className="chat-placeholder">
            <p>Start typing information about your project...</p>
            <p className="chat-hint">
              Example: "The building will be 10,000 square feet with 2 floors. It's a commercial office space."
            </p>
          </div>
        ) : (
          messages.map((message, index) => (
            <div key={index} className={`chat-message ${message.role}`}>
              <div className="message-content">{message.content}</div>
            </div>
          ))
        )}
      </div>

      <div className="chat-input-area">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyPress={handleKeyPress}
          placeholder="Type project details here..."
          rows="3"
          disabled={loading}
        />
        <div className="chat-actions">
          <button onClick={handleSend} className="btn-secondary" disabled={loading}>
            Add Message
          </button>
          <button onClick={handleClear} className="btn-secondary" disabled={loading}>
            Clear
          </button>
          <button
            onClick={handleExtract}
            className="btn-primary"
            disabled={messages.length === 0 || loading}
          >
            {loading ? 'Processing...' : 'Fill Forms with Chat Info'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ChatBox;
