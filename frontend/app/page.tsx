"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createRoom, joinRoom } from "@/lib/api";

function generateUserId() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export default function Home() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [tab, setTab] = useState<"create" | "join">("create");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleCreate() {
    if (!username.trim()) return setError("Enter a username first");
    setLoading(true);
    setError("");
    try {
      const userId = generateUserId();
      const { room_code } = await createRoom(userId, username.trim());
      sessionStorage.setItem("userId", userId);
      sessionStorage.setItem("username", username.trim());
      router.push(`/room/${room_code}`);
    } catch {
      setError("Failed to create room. Is the server running?");
    } finally {
      setLoading(false);
    }
  }

  async function handleJoin() {
    if (!username.trim()) return setError("Enter a username first");
    if (!roomCode.trim()) return setError("Enter a room code");
    setLoading(true);
    setError("");
    try {
      const userId = generateUserId();
      await joinRoom(roomCode.trim().toUpperCase(), userId, username.trim());
      sessionStorage.setItem("userId", userId);
      sessionStorage.setItem("username", username.trim());
      router.push(`/room/${roomCode.trim().toUpperCase()}`);
    } catch {
      setError("Room not found or game already started");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <h1 className="text-5xl font-bold text-white text-center mb-2 tracking-tight">
          beatdrop
        </h1>
        <p className="text-zinc-400 text-center mb-10">
          guess the song. beat your friends.
        </p>

        <div className="bg-zinc-900 rounded-2xl p-6 space-y-4">
          <input
            className="w-full bg-zinc-800 text-white rounded-lg px-4 py-3 placeholder-zinc-500 outline-none focus:ring-2 focus:ring-green-500"
            placeholder="your username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            maxLength={20}
          />

          <div className="flex rounded-lg overflow-hidden border border-zinc-700">
            <button
              className={`flex-1 py-2 text-sm font-medium transition-colors ${
                tab === "create"
                  ? "bg-green-500 text-black"
                  : "text-zinc-400 hover:text-white"
              }`}
              onClick={() => setTab("create")}
            >
              Create Room
            </button>
            <button
              className={`flex-1 py-2 text-sm font-medium transition-colors ${
                tab === "join"
                  ? "bg-green-500 text-black"
                  : "text-zinc-400 hover:text-white"
              }`}
              onClick={() => setTab("join")}
            >
              Join Room
            </button>
          </div>

          {tab === "join" && (
            <input
              className="w-full bg-zinc-800 text-white rounded-lg px-4 py-3 placeholder-zinc-500 outline-none focus:ring-2 focus:ring-green-500 uppercase tracking-widest font-mono"
              placeholder="ROOM CODE"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              maxLength={6}
            />
          )}

          {error && <p className="text-red-400 text-sm">{error}</p>}

          <button
            className="w-full bg-green-500 hover:bg-green-400 disabled:opacity-50 text-black font-semibold py-3 rounded-lg transition-colors"
            onClick={tab === "create" ? handleCreate : handleJoin}
            disabled={loading}
          >
            {loading ? "..." : tab === "create" ? "Create Room" : "Join Room"}
          </button>
        </div>
      </div>
    </div>
  );
}
