import React, { useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Bot, Plus, Send, Paperclip, Image, Mic, Menu, Sun, Moon, Globe, MessageSquare, Sparkles, X } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import "./styles.css";

function App() {
  const [messages, setMessages] = useState([]);
  const [value, setValue] = useState("");
  const [dark, setDark] = useState(true);
  const [lang, setLang] = useState("English");
  const [sidebar, setSidebar] = useState(true);
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);

  const send = async () => {
    const text = value.trim();
    if ((!text && !file) || loading) return;
    const userMessage = { role: "user", text: text || "Please review this attachment.", file: file?.name };
    const updated = [...messages, userMessage];
    setMessages(updated);
    setValue("");
    setFile(null);
    setLoading(true);
    try {
      const response = await fetch("/.netlify/functions/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: updated.map(m => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.text }] }))
        })
      });

      const rawBody = await response.text();
      let data = {};
      try {
        data = rawBody ? JSON.parse(rawBody) : {};
      } catch {
        const preview = rawBody.replace(/\s+/g, " ").slice(0, 180);
        throw new Error(`Server returned non-JSON response (HTTP ${response.status}). ${preview || "Empty response"}`);
      }

      if (!response.ok) {
        throw new Error(data.error || `AI request failed (HTTP ${response.status}). Check the Netlify function logs.`);
      }
      if (!data.reply) throw new Error("The server responded successfully but returned no reply.");
      setMessages(old => [...old, { role: "assistant", text: data.reply }]);
    } catch (error) {
      setMessages(old => [...old, { role: "assistant", text: "Error: " + error.message }]);
    } finally {
      setLoading(false);
    }
  };

  return <div className={dark ? "app dark" : "app light"}>
    {sidebar && <aside className="sidebar">
      <div className="brand"><div className="brand-icon"><Sparkles size={19}/></div><span>OUS <b>AI</b></span><button className="icon-btn close" onClick={()=>setSidebar(false)}><X size={17}/></button></div>
      <button className="new-chat" onClick={()=>setMessages([])}><Plus size={18}/> New chat</button>
      <div className="side-label">WORKSPACE</div>
      <div className="side-item active"><MessageSquare size={17}/> Chat</div>
      <div className="side-item"><Image size={17}/> Images <small>Soon</small></div>
      <div className="side-item"><Paperclip size={17}/> Files <small>Soon</small></div>
      <div className="side-bottom"><div className="avatar">O</div><div><b>Guest</b><small>Personal workspace</small></div></div>
    </aside>}
    <main className="main">
      <header className="topbar"><div className="top-left"><button className="icon-btn" onClick={()=>setSidebar(!sidebar)}><Menu size={19}/></button><span className="model">OUS AI <span className="beta">BETA</span></span></div><div className="top-actions"><Globe size={16}/><select value={lang} onChange={e=>setLang(e.target.value)}><option>English</option><option>العربية</option><option>Español</option><option>Français</option></select><button className="icon-btn" onClick={()=>setDark(!dark)}>{dark?<Sun size={18}/>:<Moon size={18}/>}</button></div></header>
      <section className="content">
        {messages.length === 0 ? <div className="welcome"><div className="hero-icon"><Bot size={32}/></div><div className="eyebrow">YOUR AI WORKSPACE</div><h1>What can I help<br/><span>you with today?</span></h1><p>Think, create, explore and get things done with OUS AI.</p><div className="suggestions"><button onClick={()=>setValue("Explain a difficult topic simply")}> <span>✦</span> Explain a topic</button><button onClick={()=>setValue("Help me write something")}> <span>✎</span> Write anything</button><button onClick={()=>setValue("Give me ideas for a project")}> <span>◇</span> Brainstorm ideas</button></div></div> :
        <div className="conversation">{messages.map((m,i)=><div className={"message "+m.role} key={i}><div className="msg-avatar">{m.role==="assistant"?<Sparkles size={16}/> : "O"}</div><div className="msg-body"><b>{m.role==="assistant"?"OUS AI":"You"}</b>{m.role === "assistant" ? <div className="markdown-content"><ReactMarkdown remarkPlugins={[remarkGfm]}>{m.text}</ReactMarkdown></div> : <p>{m.text}</p>}{m.file&&<small className="attachment">📎 {m.file}</small>}</div></div>)}
          {loading && <div className="message assistant"><div className="msg-avatar"><Sparkles size={16}/></div><div className="msg-body"><b>OUS AI</b><p>Thinking...</p></div></div>}
        </div>}
        <div className="composer-wrap"><div className="composer"><textarea ref={inputRef} value={value} onChange={e=>setValue(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();send()}}} placeholder="Message OUS AI..." rows="1"/><div className="composer-tools"><div className="tool-left"><button className="tool-btn" onClick={()=>inputRef.current?.focus()} title="Attach file"><Paperclip size={18}/></button><label className="tool-btn" title="Choose image"><Image size={18}/><input type="file" hidden onChange={e=>setFile(e.target.files?.[0]||null)}/></label>{file&&<span className="file-name">{file.name}</span>}</div><div className="tool-right"><button className="tool-btn" title="Voice (coming soon)"><Mic size={18}/></button><button className="send-btn" onClick={send} disabled={loading}><Send size={17}/></button></div></div></div><div className="disclaimer">OUS AI can make mistakes. Check important information.</div></div>
      </section>
    </main>
  </div>;
}
createRoot(document.getElementById("root")).render(<App/>);
