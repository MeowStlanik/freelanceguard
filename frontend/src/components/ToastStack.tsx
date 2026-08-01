import type { ToastMessage } from "../types";

export function ToastStack({ messages }: { messages: ToastMessage[] }) {
  return (
    <div className="toast-stack" aria-live="polite">
      {messages.map((message) => (
        <div className={`toast toast-${message.tone}`} key={message.id}>
          <span className="toast-icon">
            {message.tone === "success" ? "✓" : message.tone === "error" ? "!" : "i"}
          </span>
          <span><strong>{message.title}</strong>{message.detail && <small>{message.detail}</small>}</span>
        </div>
      ))}
    </div>
  );
}
