import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useUI } from "../../context/UIContext";
import { useToast } from "../../context/ToastContext";
import { resizeAndCompressImage } from "../../utils/image";
import { DEFAULT_AVATAR } from "../../utils/avatar";

export default function ChatsView() {
  const { apiFetch, currentUser } = useAuth();
  const { chatSession, openChatSession, openUserProfileModal } = useUI();
  const showToast = useToast();

  const [chats, setChats] = useState([]);
  const [messages, setMessages] = useState([]);
  const [messageInput, setMessageInput] = useState("");
  const [attachedImage, setAttachedImage] = useState(null);
  const feedRef = useRef(null);
  const fileInputRef = useRef(null);

  const loadActiveChats = useCallback(async () => {
    try {
      const data = await apiFetch("/api/chats/active");
      setChats(data);
    } catch (err) {
      console.error("Failed to load active chats", err);
    }
  }, [apiFetch]);

  useEffect(() => {
    loadActiveChats();
  }, [loadActiveChats]);

  // Poll messages for the active session every 3s; cleared whenever the session changes or this
  // view unmounts (a strictly more robust replacement for the old manual clearInterval-on-navigate
  // check, since React's unmount lifecycle guarantees cleanup regardless of how navigation happens).
  useEffect(() => {
    if (!chatSession) return;
    let cancelled = false;
    const fetchMessages = async () => {
      try {
        const data = await apiFetch(
          `/api/chats/messages?job_id=${chatSession.jobId}&participant_id=${chatSession.partnerId}`
        );
        if (!cancelled) setMessages(data);
      } catch (err) {
        console.error("Error polling messages", err);
      }
    };
    fetchMessages();
    const timer = setInterval(fetchMessages, 3000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [chatSession, apiFetch]);

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [messages]);

  const sendMessage = async () => {
    const content = messageInput.trim();
    const image = attachedImage;
    if ((!content && !image) || !chatSession) return;
    try {
      await apiFetch("/api/chats/send", {
        method: "POST",
        body: JSON.stringify({
          job_id: chatSession.jobId,
          receiver_id: chatSession.partnerId,
          content: content || (image ? "[Photo Attached]" : ""),
          image,
        }),
      });
      setMessageInput("");
      setAttachedImage(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      const data = await apiFetch(
        `/api/chats/messages?job_id=${chatSession.jobId}&participant_id=${chatSession.partnerId}`
      );
      setMessages(data);
      loadActiveChats();
    } catch (err) {
      showToast("Failed to send message", err.message);
    }
  };

  const handleImagePick = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const dataUrl = await resizeAndCompressImage(file, 600, 600, 0.7);
      setAttachedImage(dataUrl);
    } catch {
      showToast("Attachment Failed", "Could not process that image.");
    }
  };

  return (
    <div id="chats-view" className="subview active">
      <div className="chat-container-layout">
        <div className="chat-sidebar">
          <h3>Conversations</h3>
          <div id="active-chats-list" className="active-chats-list">
            {chats.length === 0 ? (
              <p className="no-chats-msg">No active conversations yet.</p>
            ) : (
              chats.map((chat) => {
                const isActive =
                  chatSession && chatSession.partnerId === chat.partner_id && chatSession.jobId === chat.job_id;
                return (
                  <div
                    key={`${chat.job_id}-${chat.partner_id}`}
                    className={`chat-item${isActive ? " active" : ""}`}
                    onClick={() =>
                      openChatSession(chat.job_id, chat.partner_id, chat.partner_name, chat.job_title, chat.partner_picture)
                    }
                  >
                    <img src={chat.partner_picture || DEFAULT_AVATAR} alt="Avatar" />
                    <div className="chat-item-details">
                      <div className="chat-item-name">
                        <span>{chat.partner_name}</span>
                        <span className="chat-item-time">
                          {new Date(chat.latest_timestamp).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      <div className="chat-item-job">{chat.job_title}</div>
                      <div className="chat-item-preview">{chat.latest_message}</div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="chat-main">
          <div
            id="chat-window-header"
            className={`chat-header${chatSession ? "" : " hidden"}`}
            style={{ cursor: "pointer" }}
            title="Click to view profile"
            onClick={() => chatSession && openUserProfileModal(chatSession.partnerId)}
          >
            <img
              id="chat-partner-avatar"
              src={chatSession ? chatSession.partnerPic || DEFAULT_AVATAR : undefined}
              alt="Avatar"
            />
            <div className="chat-header-details">
              <div id="chat-partner-name">{chatSession ? chatSession.partnerName : "Select a Chat"}</div>
              <div id="chat-job-title" className="chat-header-job">
                {chatSession ? chatSession.jobTitle : "to view messages"}
              </div>
            </div>
          </div>

          <div id="chat-messages-feed" className="chat-messages-feed" ref={feedRef}>
            {!chatSession || messages.length === 0 ? (
              <div className="chat-intro-placeholder">
                <div className="placeholder-icon">💬</div>
                <h4>{chatSession ? "Conversation Started" : "Start Chatting"}</h4>
                <p>
                  {chatSession
                    ? "Send a message to say hello!"
                    : 'Select a contact from the sidebar or click "Chat" on a job offer/applicant request.'}
                </p>
              </div>
            ) : (
              messages.map((msg, i) => {
                const isOutgoing = msg.sender_id === currentUser.id;
                const timeStr = new Date(msg.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
                return (
                  <div key={msg.id || i} className={`chat-message-bubble ${isOutgoing ? "outgoing" : "incoming"}`}>
                    {msg.image && (
                      <img
                        src={msg.image}
                        className="chat-img-attachment"
                        onClick={() => window.open(msg.image, "_blank")}
                        alt="attachment"
                      />
                    )}
                    <div>{msg.content}</div>
                    <span className="message-timestamp">{timeStr}</span>
                  </div>
                );
              })
            )}
          </div>

          <div id="chat-input-bar" className={`chat-input-container${chatSession ? "" : " hidden"}`} style={{ gap: "8px" }}>
            <input
              type="file"
              id="chat-image-file"
              accept="image/*"
              style={{ display: "none" }}
              ref={fileInputRef}
              onChange={handleImagePick}
            />
            <button
              type="button"
              id="chat-attach-photo-btn"
              className="btn btn-secondary"
              style={{ padding: "10px 14px" }}
              title="Attach Photo"
              onClick={() => fileInputRef.current?.click()}
            >
              📷
            </button>
            {attachedImage && (
              <div
                id="chat-image-preview-badge"
                style={{
                  display: "flex",
                  alignItems: "center",
                  background: "rgba(6, 182, 212, 0.15)",
                  border: "1px solid var(--theme-primary)",
                  borderRadius: "8px",
                  padding: "4px 8px",
                  gap: "6px",
                  whiteSpace: "nowrap",
                }}
              >
                <span style={{ fontSize: "12px", color: "var(--theme-primary)" }}>📷 Photo</span>
                <button
                  type="button"
                  id="clear-chat-image-btn"
                  style={{
                    background: "none",
                    border: "none",
                    color: "var(--accent-red)",
                    cursor: "pointer",
                    fontSize: "14px",
                    fontWeight: "bold",
                    padding: "0 4px",
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setAttachedImage(null);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                >
                  ✕
                </button>
              </div>
            )}
            <input
              type="text"
              id="chat-message-input"
              placeholder="Type a message..."
              value={messageInput}
              onChange={(e) => setMessageInput(e.target.value)}
              onKeyPress={(e) => {
                if (e.key === "Enter") sendMessage();
              }}
            />
            <button id="send-chat-btn" className="btn btn-primary" onClick={sendMessage}>
              Send
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
