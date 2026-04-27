import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Send, 
  Plus, 
  MessageSquare, 
  History, 
  PanelLeft, 
  Settings, 
  User, 
  Bot, 
  Trash2, 
  MoreVertical,
  Sparkles,
  Search,
  PenTool,
  Lightbulb,
  ChevronRight
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { ai, DEFAULT_MODEL, SYSTEM_INSTRUCTION } from './lib/gemini';
import { type Message, type ChatSession } from './types';
import { cn } from './lib/utils';

const SUGGESTED_PROMPTS = [
  { icon: Search, label: 'Explain concepts', prompt: 'Explain how quantum computing works in simple terms.' },
  { icon: PenTool, label: 'Help me write', prompt: 'Write a polite resignation email for a software engineer role.' },
  { icon: Lightbulb, label: 'Brainstorm ideas', prompt: 'Give me 5 startup ideas for sustainable living.' },
  { icon: MessageSquare, label: 'Just chat', prompt: 'Tell me a funny joke about robots.' },
];

export default function App() {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Load from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('nova_ai_sessions');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setSessions(parsed);
        if (parsed.length > 0) {
          setActiveSessionId(parsed[0].id);
        }
      } catch (e) {
        console.error('Failed to parse sessions', e);
      }
    }
  }, []);

  // Save to localStorage
  useEffect(() => {
    if (sessions.length > 0) {
      localStorage.setItem('nova_ai_sessions', JSON.stringify(sessions));
    }
  }, [sessions]);

  // Scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [sessions, activeSessionId, isLoading]);

  // Auto-resize input
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.style.height = 'auto';
      inputRef.current.style.height = `${inputRef.current.scrollHeight}px`;
    }
  }, [input]);

  const activeSession = sessions.find(s => s.id === activeSessionId) || null;

  const createNewSession = (initialPrompt?: string) => {
    const newSession: ChatSession = {
      id: crypto.randomUUID(),
      title: initialPrompt ? (initialPrompt.length > 30 ? initialPrompt.slice(0, 30) + '...' : initialPrompt) : 'New Chat',
      messages: [],
      updatedAt: Date.now(),
    };
    setSessions([newSession, ...sessions]);
    setActiveSessionId(newSession.id);
    if (initialPrompt) {
      handleSendMessage(initialPrompt, newSession.id);
    }
  };

  const deleteSession = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const newSessions = sessions.filter(s => s.id !== id);
    setSessions(newSessions);
    if (activeSessionId === id) {
      setActiveSessionId(newSessions.length > 0 ? newSessions[0].id : null);
    }
  };

  const handleSendMessage = async (content: string, sessionId?: string) => {
    const targetSessionId = sessionId || activeSessionId;
    if (!content.trim() || isLoading) return;

    let currentSession = sessions.find(s => s.id === targetSessionId);
    
    // If no session exists, create one
    if (!currentSession) {
      createNewSession(content);
      return;
    }

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content,
      timestamp: Date.now(),
    };

    const updatedSession = {
      ...currentSession,
      messages: [...currentSession.messages, userMessage],
      updatedAt: Date.now(),
      title: currentSession.messages.length === 0 ? (content.length > 30 ? content.slice(0, 30) + '...' : content) : currentSession.title
    };

    setSessions(prev => prev.map(s => s.id === targetSessionId ? updatedSession : s));
    setInput('');
    setIsLoading(true);

    try {
      const history = currentSession.messages.map(m => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: m.content }]
      }));

      const chat = ai.chats.create({
        model: DEFAULT_MODEL,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
        },
        history: history as any,
      });

      const result = await chat.sendMessage({
        message: content,
      });

      const botMessage: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: result.text || "I'm sorry, I couldn't generate a response.",
        timestamp: Date.now(),
      };

      setSessions(prev => prev.map(s => s.id === targetSessionId ? {
        ...s,
        messages: [...s.messages, userMessage, botMessage],
        updatedAt: Date.now()
      } : s));
    } catch (error) {
      console.error('Gemini API Error:', error);
      const errorMessage: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: "Error: I'm having trouble connecting right now. Please check your API key or try again later.",
        timestamp: Date.now(),
      };
      setSessions(prev => prev.map(s => s.id === targetSessionId ? {
        ...s,
        messages: [...s.messages, userMessage, errorMessage],
        updatedAt: Date.now()
      } : s));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex h-screen w-full bg-white font-sans overflow-hidden">
      {/* Sidebar Overlay for mobile */}
      <AnimatePresence>
        {!sidebarOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(true)}
            className="fixed inset-0 bg-black/20 z-20 md:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <motion.nav
        animate={{ width: sidebarOpen ? 280 : 0, opacity: sidebarOpen ? 1 : 0 }}
        className="h-full bg-slate-50 border-r border-slate-200 flex flex-col z-30 relative overflow-hidden"
      >
        <div className="p-4 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-slate-800">
            <div className="w-8 h-8 bg-slate-900 rounded-lg flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <span>Nova AI</span>
          </div>
          <button 
            onClick={() => setSidebarOpen(false)}
            className="p-1.5 hover:bg-slate-200 rounded-md transition-colors text-slate-500"
          >
            <PanelLeft className="w-5 h-5" />
          </button>
        </div>

        <button
          onClick={() => createNewSession()}
          className="mx-4 my-2 flex items-center justify-center gap-2 p-2.5 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-all shadow-sm group"
        >
          <Plus className="w-4 h-4 text-slate-600 group-hover:text-slate-900" />
          <span className="text-sm font-medium text-slate-600 group-hover:text-slate-900">New Chat</span>
        </button>

        <div className="flex-1 overflow-y-auto px-4 py-2 space-y-1">
          <div className="text-[10px] uppercase tracking-wider font-bold text-slate-400 mb-2 mt-4 px-2">History</div>
          {sessions.length === 0 ? (
            <div className="text-xs text-slate-400 px-2 py-4 italic text-center">No chats yet</div>
          ) : (
            sessions.map(s => (
              <button
                key={s.id}
                onClick={() => setActiveSessionId(s.id)}
                className={cn(
                  "w-full text-left group relative p-2.5 rounded-xl flex items-center gap-3 transition-all",
                  activeSessionId === s.id 
                    ? "bg-slate-200 shadow-sm" 
                    : "hover:bg-slate-100"
                )}
              >
                <MessageSquare className={cn(
                  "w-4 h-4 flex-shrink-0",
                  activeSessionId === s.id ? "text-slate-900" : "text-slate-400"
                )} />
                <span className={cn(
                  "text-sm truncate pr-6",
                  activeSessionId === s.id ? "font-medium text-slate-900" : "text-slate-600"
                )}>
                  {s.title}
                </span>
                <button
                  onClick={(e) => deleteSession(s.id, e)}
                  className="absolute right-2.5 opacity-0 group-hover:opacity-100 p-1 hover:bg-slate-200 rounded-md transition-all text-slate-400 hover:text-red-500"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </button>
            ))
          )}
        </div>

        <div className="p-4 border-t border-slate-200">
          <button className="w-full flex items-center gap-3 p-2.5 hover:bg-slate-100 rounded-xl transition-colors text-slate-600">
            <Settings className="w-4 h-4" />
            <span className="text-sm">Settings</span>
          </button>
        </div>
      </motion.nav>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-full relative min-w-0">
        {/* Header */}
        <header className="h-16 border-b border-slate-100 flex items-center px-4 justify-between bg-white/80 backdrop-blur-md sticky top-0 z-10 w-full">
          <div className="flex items-center gap-4">
            {!sidebarOpen && (
              <button 
                onClick={() => setSidebarOpen(true)}
                className="p-2 hover:bg-slate-100 rounded-md transition-colors text-slate-500"
              >
                <PanelLeft className="w-5 h-5" />
              </button>
            )}
            <h1 className="font-semibold text-slate-800 truncate">
              {activeSession ? activeSession.title : 'Nova AI Assistant'}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <div className="text-[10px] px-2 py-1 bg-slate-100 text-slate-500 rounded-full font-mono">
              {DEFAULT_MODEL}
            </div>
          </div>
        </header>

        {/* Chat Area */}
        <div className="flex-1 overflow-y-auto px-4 md:px-8 pb-32">
          {!activeSession || activeSession.messages.length === 0 ? (
            <div className="max-w-3xl mx-auto h-full flex flex-col items-center justify-center py-12 md:py-24 text-center">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-16 h-16 bg-slate-900 rounded-2xl flex items-center justify-center mb-6 shadow-xl shadow-slate-200"
              >
                <Sparkles className="w-8 h-8 text-white" />
              </motion.div>
              <motion.h2 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="text-3xl font-bold text-slate-900 mb-4"
              >
                How can I help you today?
              </motion.h2>
              <motion.p 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="text-slate-500 max-w-md mb-12 leading-relaxed"
              >
                Nova AI can help you with writing, brainstorming, research, or just a friendly conversation.
              </motion.p>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full max-w-2xl">
                {SUGGESTED_PROMPTS.map((item, idx) => (
                  <motion.button
                    key={item.label}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.3 + idx * 0.05 }}
                    onClick={() => handleSendMessage(item.prompt)}
                    className="p-5 text-left border border-slate-200 rounded-2xl hover:border-slate-400 hover:bg-slate-50 transition-all group relative overflow-hidden"
                  >
                    <div className="bg-slate-100 p-2 rounded-lg w-fit mb-3 group-hover:bg-white transition-colors">
                      <item.icon className="w-4 h-4 text-slate-600" />
                    </div>
                    <div className="font-semibold text-slate-900 mb-1 flex items-center gap-1">
                      {item.label}
                      <ChevronRight className="w-3.5 h-3.5 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                    </div>
                    <p className="text-xs text-slate-500 line-clamp-2">{item.prompt}</p>
                  </motion.button>
                ))}
              </div>
            </div>
          ) : (
            <div className="max-w-4xl mx-auto py-8 space-y-8">
              {activeSession.messages.map((m, idx) => (
                <div key={m.id} className={cn(
                  "flex gap-4 md:gap-6",
                  m.role === 'user' ? "flex-row-reverse" : "flex-row"
                )}>
                  <div className={cn(
                    "w-8 h-8 rounded-lg flex-shrink-0 flex items-center justify-center mt-1",
                    m.role === 'user' ? "bg-slate-100 text-slate-600" : "bg-slate-900 text-white"
                  )}>
                    {m.role === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                  </div>
                  <div className={cn(
                    "flex-1 max-w-[85%]",
                    m.role === 'user' && "text-right"
                  )}>
                    <div className={cn(
                      "inline-block rounded-2xl px-5 py-4",
                      m.role === 'user' 
                        ? "bg-slate-100 text-slate-800 rounded-tr-none" 
                        : "bg-white border border-slate-100 text-slate-800 rounded-tl-none shadow-sm"
                    )}>
                      <div className={cn("markdown-body", m.role === 'user' && "text-right")}>
                        <ReactMarkdown>{m.content}</ReactMarkdown>
                      </div>
                    </div>
                    <div className={cn(
                      "text-[10px] text-slate-400 mt-2 font-medium tracking-wide",
                      m.role === 'user' ? "text-right" : "text-left"
                    )}>
                      {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                </div>
              ))}
              {isLoading && (
                <div className="flex gap-4 md:gap-6">
                  <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex-shrink-0 flex items-center justify-center">
                    <Bot className="w-4 h-4 animate-pulse" />
                  </div>
                  <div className="bg-white border border-slate-100 rounded-2xl rounded-tl-none px-5 py-4 shadow-sm animate-pulse">
                    <div className="flex gap-1">
                      <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                      <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                      <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce"></div>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input Area */}
        <div className="absolute bottom-0 left-0 right-0 p-4 md:p-8 bg-gradient-to-t from-white via-white to-transparent pointer-events-none">
          <div className="max-w-4xl mx-auto relative pointer-events-auto">
            <div className="relative bg-white border border-slate-200 rounded-2xl shadow-xl shadow-slate-100 transition-all focus-within:border-slate-400 focus-within:shadow-slate-200">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage(input);
                  }
                }}
                placeholder="Ask Nova anything..."
                rows={1}
                className="w-full bg-transparent p-4 pr-16 focus:outline-none resize-none min-h-[56px] max-h-48 text-slate-800 placeholder:text-slate-400"
                style={{ height: 'auto' }}
              />
              <div className="absolute right-3 bottom-2.5 flex items-center gap-2">
                <button
                  disabled={!input.trim() || isLoading}
                  onClick={() => handleSendMessage(input)}
                  className={cn(
                    "p-2 rounded-xl transition-all",
                    input.trim() && !isLoading 
                      ? "bg-slate-900 text-white hover:scale-105 active:scale-95 shadow-md shadow-slate-200" 
                      : "text-slate-300 pointer-events-none"
                  )}
                >
                  {isLoading ? (
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <Send className="w-5 h-5" />
                  )}
                </button>
              </div>
            </div>
            <p className="text-[10px] text-center text-slate-400 mt-3 font-medium tracking-wide">
              Nova AI can make mistakes. Consider checking important information.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

