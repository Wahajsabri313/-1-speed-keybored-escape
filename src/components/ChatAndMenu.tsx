import React, { useEffect, useRef, useState } from 'react';
import type { ChatMessage, ModalTab } from '../game/types';

interface ChatAndMenuProps {
  playerName: string;
  isOwnerAdmin: boolean;
  musicEnabled: boolean;
  onToggleMusic: () => void;
  onRespawn: () => void;
  onOpenModal: (tab: ModalTab) => void;
  onOpenAdmin?: () => void;
}

const CHAT_BUS_NAME = 'keyboard_escape_chat_bus';

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'sys_1',
    channel: 'here',
    author: 'System',
    text: 'Welcome to +1 Speed Keyboard Escape! Step on numbered treadmills or sprint across the 16 carpeted stages!',
    timestamp: Date.now() - 15000,
  },
  {
    id: 'npc_chat_1',
    channel: 'global',
    author: 'QuantumEscaper',
    text: 'Just reached Stage 12! Watch out for the disappearing chocolate bridges!',
    timestamp: Date.now() - 9000,
  },
];

export const ChatAndMenu: React.FC<ChatAndMenuProps> = ({
  playerName,
  isOwnerAdmin,
  musicEnabled,
  onToggleMusic,
  onRespawn,
  onOpenModal,
  onOpenAdmin,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [channel, setChannel] = useState<'here' | 'global'>('here');
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [draft, setDraft] = useState('');
  const bcRef = useRef<BroadcastChannel | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const bc = new BroadcastChannel(CHAT_BUS_NAME);
    bcRef.current = bc;
    bc.onmessage = (e: MessageEvent) => {
      const msg = e.data as ChatMessage | undefined;
      if (!msg || !msg.id) return;
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev.slice(-30), msg]));
    };
    return () => {
      bc.close();
      bcRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, chatOpen, channel]);

  const sendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    const msg: ChatMessage = {
      id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      channel,
      author: playerName || 'You',
      text: trimmed,
      isOwner: isOwnerAdmin,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev.slice(-30), msg]);
    bcRef.current?.postMessage(msg);
    setDraft('');
  };

  const filtered = messages.filter((m) => m.channel === channel);

  return (
    <div className="pointer-events-auto relative flex items-start gap-1.5">
      {/* Hamburger System Menu (No Report button) */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="System Menu"
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border-2 border-slate-600 bg-slate-950/85 text-sm font-black text-white shadow-lg backdrop-blur-md hover:bg-slate-800 sm:h-9 sm:w-9"
        >
          ☰
        </button>

        {menuOpen && (
          <div className="absolute top-10 left-0 z-40 w-48 overflow-hidden rounded-2xl border-2 border-slate-700 bg-slate-950/95 p-1.5 shadow-2xl backdrop-blur-md">
            {isOwnerAdmin && onOpenAdmin && (
              <button
                type="button"
                onClick={() => {
                  onOpenAdmin();
                  setMenuOpen(false);
                }}
                className="mb-1 flex w-full cursor-pointer items-center rounded-xl border border-rose-400/60 bg-rose-500/20 px-3 py-2 text-left text-xs font-black text-rose-200 hover:bg-rose-500/35"
              >
                🛡️ Admin Panel
              </button>
            )}
            {(
              [
                ['👥 People', () => onOpenModal('people')],
                ['🔄 Respawn', () => onRespawn()],
                ['🧑 Change Avatar', () => onOpenModal('avatar')],
                ['🎒 Inventory', () => onOpenModal('inventory')],
                ['💎 Shop', () => onOpenModal('gemShop')],
                [`🎵 Music: ${musicEnabled ? 'ON' : 'OFF'}`, () => onToggleMusic()],
              ] as const
            ).map(([label, handler]) => (
              <button
                key={label}
                type="button"
                onClick={() => {
                  handler();
                  setMenuOpen(false);
                }}
                className="flex w-full cursor-pointer items-center rounded-xl px-3 py-2 text-left text-xs font-black text-slate-100 hover:bg-slate-800"
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Chat Bubble Toggle */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setChatOpen((v) => !v)}
          aria-label="Toggle Chat"
          className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border-2 text-sm font-black shadow-lg backdrop-blur-md sm:h-9 sm:w-9 ${
            chatOpen
              ? 'border-cyan-300 bg-cyan-400 text-slate-950'
              : 'border-slate-600 bg-slate-950/85 text-white hover:bg-slate-800'
          }`}
        >
          💬
        </button>

        {chatOpen && (
          <div className="absolute top-10 left-0 z-40 flex w-64 flex-col overflow-hidden rounded-2xl border-2 border-slate-700 bg-slate-950/92 shadow-2xl backdrop-blur-md sm:w-72">
            {/* Here / Global Tabs */}
            <div className="flex items-center border-b border-slate-800 bg-slate-900/90 p-1">
              {(['here', 'global'] as const).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setChannel(ch)}
                  className={`flex-1 cursor-pointer rounded-xl py-1 text-[11px] font-black uppercase ${
                    channel === ch ? 'bg-cyan-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {ch === 'here' ? 'Here' : 'Global'}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                className="ml-1 px-2 text-xs font-black text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div ref={listRef} className="game-scroll max-h-36 space-y-1.5 overflow-y-auto p-2.5 text-[11px]">
              {filtered.length === 0 ? (
                <div className="text-slate-500">No messages in {channel} chat yet.</div>
              ) : (
                filtered.map((m) => (
                  <div key={m.id} className="leading-snug text-slate-200">
                    {m.isOwner ? (
                      <span className="font-black">
                        <span className="owner-rainbow-text drop-shadow-[0_0_6px_rgba(255,215,0,0.4)]">
                          👑Owner👑
                        </span>{' '}
                        <span className="text-amber-200">{m.author}: </span>
                      </span>
                    ) : (
                      <span className="font-black text-cyan-300">{m.author}: </span>
                    )}
                    <span>{m.text}</span>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={sendMessage} className="flex border-t border-slate-800 bg-slate-900 p-1.5">
              <input
                type="text"
                maxLength={120}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={`Chat (${channel})...`}
                className="min-w-0 flex-1 rounded-lg bg-slate-950 px-2 py-1 text-xs font-semibold text-white outline-none"
              />
              <button
                type="submit"
                className="ml-1.5 cursor-pointer rounded-lg bg-cyan-400 px-2.5 py-1 text-[11px] font-black text-slate-950"
              >
                Send
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
