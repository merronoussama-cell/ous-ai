import React, { useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Bot, Plus, Send, Paperclip, Image, Menu, Sun, Moon, Globe,
  MessageSquare, Sparkles, X, Search, FileText, LoaderCircle,
  ChevronDown, ExternalLink, Brain, ShieldCheck
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import "./styles.css";

const MAX_FILE_BYTES = 3 * 1024 * 1024;
const MIME_BY_EXTENSION = {
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg",
  webp: "image/webp", bmp: "image/bmp",
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  dotx: "application/vnd.openxmlformats-officedocument.wordprocessingml.template",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  odp: "application/vnd.oasis.opendocument.presentation",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ods: "application/vnd.oasis.opendocument.spreadsheet",
  odt: "application/vnd.oasis.opendocument.text",
  txt: "text/plain", md: "text/markdown", csv: "text/csv",
  json: "application/json", html: "text/html", htm: "text/html", xml: "text/xml"
};
const TEXT_MIME_TYPES = new Set([
  "text/plain", "text/markdown", "text/csv", "text/html", "text/xml", "application/json"
]);

function readBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const comma = result.indexOf(",");
      if (comma < 0) reject(new Error("Could not read this file."));
      else resolve(result.slice(comma + 1));
    };
    reader.onerror = () => reject(new Error("Could not read this file."));
    reader.readAsDataURL(file);
  });
}

async function prepareAttachment(file) {
  const extension = file.name.split(".").pop()?.toLowerCase() || "";
  const mimeType = MIME_BY_EXTENSION[extension] || file.type;
  if (!Object.values(MIME_BY_EXTENSION).includes(mimeType)) {
    throw new Error("This file type is not supported. Choose an image, PDF, Word, Excel, PowerPoint, OpenDocument, TXT, Markdown, CSV, JSON, or HTML file.");
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error("This file is larger than 3 MB. Please compress it or choose a smaller file.");
  }
  if (TEXT_MIME_TYPES.has(mimeType)) {
    const text = await file.text();
    if (!text.trim()) throw new Error("This text file is empty.");
    if (text.length > 250000) throw new Error("This text file is longer than 250,000 characters.");
    return { name: file.name, mimeType, text };
  }
  return { name: file.name, mimeType, data: await readBase64(file) };
}


async function pollForCompletion(interactionId, onProgress) {
  const pollStartedAt = Date.now();
  const deadline = pollStartedAt + 15 * 60 * 1000;
  let consecutiveFailures = 0;
  let pollDelayMs = 3000;

  while (Date.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, pollDelayMs));

    let response;
    try {
      response = await fetch(
        "/.netlify/functions/chat?id=" + encodeURIComponent(interactionId),
        { method: "GET", cache: "no-store" }
      );
    } catch (error) {
      consecutiveFailures += 1;
      if (consecutiveFailures > 5) throw new Error("Connection to OUS AI was lost while checking the result. Please try again.");
      onProgress?.(Date.now() - pollStartedAt);
      continue;
    }

    if (response.status === 429 || response.status >= 500) {
      consecutiveFailures += 1;
      if (consecutiveFailures > 5) throw new Error("The result service is temporarily unavailable. Please try again.");
      await new Promise(resolve => setTimeout(resolve, 5000));
      onProgress?.(Date.now() - pollStartedAt);
      continue;
    }
    consecutiveFailures = 0;
    const raw = await response.text();
    let data;
    try {
      data = raw ? JSON.parse(raw) : {};
    } catch {
      throw new Error("The status endpoint returned an unreadable response.");
    }

    if (response.status === 202 || ["in_progress", "queued", "requires_action"].includes(data.status)) {
      pollDelayMs = Math.min(Math.round(pollDelayMs * 1.45), 12000);
      onProgress?.(Date.now() - pollStartedAt);
      continue;
    }

    if (!response.ok) {
      const details = data.details ? "\\n" + data.details : "";
      throw new Error((data.error || "Could not retrieve the completed answer.") + details);
    }

    if (data.status === "completed" && data.reply) return data;
    if (data.reply) return data;
    throw new Error(data.error || "The task ended without returning an answer.");
  }

  throw new Error("This request is still running after 15 minutes. Start a new chat or try a shorter request.");
}

function getUrls(text) {
  return (String(text || "").match(/https?:\/\/[^\s<>"'`]+/gi) || []).map(url => url.replace(/[),.!?;:]+$/g, ""));
}

function App() {
  const [messages, setMessages] = useState([]);
  const [value, setValue] = useState("");
  const [dark, setDark] = useState(true);
  const [sidebar, setSidebar] = useState(true);
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [loadingLabel, setLoadingLabel] = useState("Thinking...");
  const [loadingDescription, setLoadingDescription] = useState("");
  const [searchMode, setSearchMode] = useState("auto");
  const [thinkingLevel, setThinkingLevel] = useState("medium");
  const [interactionId, setInteractionId] = useState(null);
  const [fileError, setFileError] = useState("");
  const [sendError, setSendError] = useState("");
  const inputRef = useRef(null);
  const fileInputRef = useRef(null);



  const newChat = () => {
    setMessages([]);
    setInteractionId(null);
    setValue("");
    setFile(null);
    setFileError("");
    setSendError("");
  };

  const chooseFile = (event) => {
    const selected = event.target.files?.[0] || null;
    event.target.value = "";
    setFileError("");
    if (!selected) return;
    const extension = selected.name.split(".").pop()?.toLowerCase() || "";
    const mimeType = MIME_BY_EXTENSION[extension] || selected.type;
    if (!Object.values(MIME_BY_EXTENSION).includes(mimeType)) {
      setFileError("Unsupported file type. Please select a supported image or document.");
      return;
    }
    if (selected.size > MAX_FILE_BYTES) {
      setFileError("The file is larger than 3 MB. Please compress it or choose a smaller file.");
      return;
    }
    setFile(selected);
  };

  const send = async () => {
    const text = value.trim();
    if ((!text && !file) || loading) return;

    const selectedFile = file;
    const userMessage = {
      role: "user",
      text,
      file: selectedFile?.name || null
    };
    setMessages(old => [...old, userMessage]);
    setValue("");
    setFile(null);
    setFileError("");
    setSendError("");
    setLoading(true);
    setLoadingDetails(false);
    setLoadingLabel(selectedFile ? "Reading your file..." : getUrls(text).length ? "Opening the link..." : "Thinking...");
    const detailParts = [];
    if (searchMode === "on") detailParts.push("Google Search is enabled.");
    else if (searchMode === "auto") detailParts.push("Web search activates automatically for current or research questions.");
    if (getUrls(text).length) detailParts.push("The public link will be inspected with URL Context.");
    if (selectedFile) detailParts.push("The attachment will be sent to Gemini for analysis.");
    detailParts.push("Thinking level: " + thinkingLevel + ".");
    setLoadingDescription(detailParts.join(" "));

    let attachment = null;
    try {
      if (selectedFile) attachment = await prepareAttachment(selectedFile);

      const response = await fetch("/.netlify/functions/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          attachment,
          previousInteractionId: interactionId,
          searchMode,
          thinkingLevel
        })
      });

      const raw = await response.text();
      let data = {};
      try {
        data = raw ? JSON.parse(raw) : {};
      } catch {
        throw new Error("The server returned an unreadable response (HTTP " + response.status + ").");
      }

      if (!response.ok) {
        const details = data.details ? "\\n" + data.details : "";
        throw new Error((data.error || "AI request failed (HTTP " + response.status + ").") + details);
      }

      if (data.status === "in_progress" || data.status === "queued" || (data.interactionId && !data.reply)) {
        if (!data.interactionId) throw new Error("Gemini started a task but did not return its ID.");
        setInteractionId(data.interactionId);
        setLoadingLabel("Working on your request...");
        data = await pollForCompletion(data.interactionId, (elapsedMs) => {
          const elapsedSeconds = Math.floor(elapsedMs / 1000);
          setLoadingLabel(elapsedSeconds > 30 ? "Still working through the request..." : "Working on your request...");
        });
      }

      if (!data.reply) throw new Error("The AI service completed but returned an empty answer.");

      if (data.interactionId) setInteractionId(data.interactionId);
      setMessages(old => [...old, {
        role: "assistant",
        text: data.reply,
        sources: Array.isArray(data.sources) ? data.sources : [],
        searchQueries: Array.isArray(data.searchQueries) ? data.searchQueries : [],
        toolsUsed: Array.isArray(data.toolsUsed) ? data.toolsUsed : []
      }]);
    } catch (error) {
      const message = String(error?.message || "Unknown error.");
      setSendError(message);
      if (selectedFile) setFile(selectedFile);
      setMessages(old => [...old, { role: "assistant", text: "I couldn't complete that request.\n\n" + message, isError: true }]);
    } finally {
      setLoading(false);
    }
  };

  const rotateSearchMode = () => {
    setSearchMode(current => current === "auto" ? "on" : current === "on" ? "off" : "auto");
  };

  return (
    <div className={dark ? "app dark" : "app light"}>
      {sidebar && (
        <aside className="sidebar">
          <div className="brand">
            <div className="brand-icon"><Sparkles size={19}/></div>
            <span>OUS <b>AI</b></span>
            <button className="icon-btn close" onClick={() => setSidebar(false)} aria-label="Close menu"><X size={17}/></button>
          </div>
          <button className="new-chat" onClick={newChat} disabled={loading}><Plus size={18}/> New chat</button>
          <div className="side-label">WORKSPACE</div>
          <div className="side-item active"><MessageSquare size={17}/> Chat</div>
          <div className="side-item"><Globe size={17}/> Web research <small>Ready</small></div>
          <div className="side-item"><FileText size={17}/> File analysis <small>Ready</small></div>
          <div className="side-bottom">
            <div className="avatar">O</div>
            <div><b>Guest</b><small>Guest session</small></div>
          </div>
        </aside>
      )}

      <main className="main">
        <header className="topbar">
          <div className="top-left">
            <button className="icon-btn" onClick={() => setSidebar(!sidebar)} aria-label="Toggle menu"><Menu size={19}/></button>
            <span className="model">OUS AI <span className="beta">BETA</span></span>
          </div>
          <div className="top-actions">
            <span className="model-capability"><ShieldCheck size={15}/> Web · Images · Files</span>
            <button className="icon-btn" onClick={() => setDark(!dark)} aria-label="Toggle theme">
              {dark ? <Sun size={18}/> : <Moon size={18}/>}
            </button>
          </div>
        </header>

        <section className="content">
          {messages.length === 0 ? (
            <div className="welcome">
              <div className="hero-icon"><Bot size={32}/></div>
              <div className="eyebrow">YOUR AI WORKSPACE</div>
              <h1>What can I help<br/><span>you with today?</span></h1>
              <p>Ask questions, research the web, inspect images and understand documents.</p>
              <div className="capability-grid">
                <div><Globe size={18}/><b>Web research</b><small>Search current information and cite sources</small></div>
                <div><ExternalLink size={18}/><b>Read links</b><small>Open public pages and inspect their content</small></div>
                <div><Image size={18}/><b>Understand images</b><small>Ask questions about pictures and screenshots</small></div>
                <div><FileText size={18}/><b>Read files</b><small>Analyze PDFs and common office documents</small></div>
              </div>
              <div className="suggestions">
                <button onClick={() => setValue("ابحث عن أحدث أخبار الذكاء الاصطناعي اليوم مع المصادر.")}><span>✦</span> Research the web</button>
                <button onClick={() => setValue("اشرح لي محتوى هذا الرابط وتحقق من المعلومات: https://") }><span>↗</span> Read a link</button>
                <button onClick={() => fileInputRef.current?.click()}><span>＋</span> Analyze a file</button>
              </div>
            </div>
          ) : (
            <div className="conversation">
              {messages.map((message, index) => (
                <div className={"message " + message.role} key={index}>
                  <div className="msg-avatar">
                    {message.role === "assistant" ? <Sparkles size={16}/> : "O"}
                  </div>
                  <div className="msg-body">
                    <div className="message-heading">
                      <b>{message.role === "assistant" ? "OUS AI" : "You"}</b>
                      {message.role === "assistant" && !message.isError && message.toolsUsed?.length > 0 && (
                        <span className="tool-used">{message.toolsUsed.includes("google_search") ? "Web searched" : "Link analysis"}</span>
                      )}
                    </div>
                    {message.role === "assistant" ? (
                      <div className={"markdown-content" + (message.isError ? " error-content" : "")}>
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.text}</ReactMarkdown>
                      </div>
                    ) : (
                      <p className="user-text">{message.text || "Please analyze the attached file."}</p>
                    )}
                    {message.file && <div className="message-file"><Paperclip size={13}/>{message.file}</div>}
                    {message.sources?.length > 0 && (
                      <div className="sources">
                        <b>Sources</b>
                        <div className="source-list">
                          {message.sources.map((source, sourceIndex) => (
                            <a key={source.url + sourceIndex} href={source.url} target="_blank" rel="noreferrer">
                              <ExternalLink size={12}/>{source.title || new URL(source.url).hostname}
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                    {message.searchQueries?.length > 0 && (
                      <details className="search-details">
                        <summary>Search details</summary>
                        <ul>{message.searchQueries.map((query, queryIndex) => <li key={queryIndex}>{query}</li>)}</ul>
                      </details>
                    )}
                  </div>
                </div>
              ))}
              {loading && (
                <div className="message assistant loading-message">
                  <div className="msg-avatar"><Sparkles size={16}/></div>
                  <div className="msg-body">
                    <div className="message-heading"><b>OUS AI</b><span className="thinking-label"><LoaderCircle size={13}/> {loadingLabel}</span></div>
                    <button className="details-toggle" onClick={() => setLoadingDetails(open => !open)}>
                      Details <ChevronDown size={13} className={loadingDetails ? "rotated" : ""}/>
                    </button>
                    {loadingDetails && <p className="activity-details">{loadingDescription}</p>}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="composer-wrap">
            <div className="composer">
              {file && (
                <div className="selected-file">
                  <div className="selected-file-icon">{file.type.startsWith("image/") ? <Image size={17}/> : <FileText size={17}/>}</div>
                  <div className="selected-file-info"><b>{file.name}</b><small>{(file.size / 1024 / 1024).toFixed(2)} MB · Ready to analyze</small></div>
                  <button className="icon-btn" onClick={() => setFile(null)} aria-label="Remove attachment"><X size={16}/></button>
                </div>
              )}
              <textarea
                ref={inputRef}
                value={value}
                onChange={event => setValue(event.target.value)}
                onKeyDown={event => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    send();
                  }
                }}
                placeholder="Message OUS AI..."
                rows="1"
                aria-label="Message OUS AI"
              />
              {fileError && <div className="inline-error">{fileError}</div>}
              <div className="composer-tools">
                <div className="tool-left">
                  <button className="tool-btn" onClick={() => fileInputRef.current?.click()} title="Attach image or document" aria-label="Attach file">
                    <Paperclip size={18}/>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    hidden
                    accept=".png,.jpg,.jpeg,.webp,.bmp,.pdf,.doc,.docx,.dotx,.ppt,.pptx,.odp,.xls,.xlsx,.ods,.odt,.txt,.md,.csv,.json,.html,.htm,.xml"
                    onChange={chooseFile}
                  />
                  <button className={"mode-chip " + (searchMode === "on" ? "selected" : "")} onClick={rotateSearchMode} title="Cycle web search: Auto, On, Off">
                    <Globe size={14}/><span>Web: {searchMode === "auto" ? "Auto" : searchMode === "on" ? "On" : "Off"}</span>
                  </button>
                  <label className="thinking-control" title="Choose reasoning depth">
                    <Brain size={14}/>
                    <select value={thinkingLevel} onChange={event => setThinkingLevel(event.target.value)} aria-label="Thinking level">
                      <option value="low">Fast</option>
                      <option value="medium">Thinking</option>
                      <option value="high">Deep</option>
                    </select>
                  </label>
                </div>
                <div className="tool-right">
                  <button className="send-btn" onClick={send} disabled={loading || (!value.trim() && !file)} aria-label="Send message">
                    {loading ? <LoaderCircle size={17} className="spin"/> : <Send size={17}/>}
                  </button>
                </div>
              </div>
            </div>
            <div className="privacy-note">Messages and uploaded files are processed and interactions are stored by Google Gemini for up to 7 days to support chat continuity. Do not upload passwords, payment details, or confidential files.</div>
            <div className="disclaimer">OUS AI can make mistakes. Check important information and open sources to verify.</div>
            {sendError && <div className="send-error" role="status">{sendError}</div>}
          </div>
        </section>
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App/>);
