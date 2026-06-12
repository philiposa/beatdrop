const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export interface Track {
  track_id: string;
  track_name: string;
  artist_name: string;
  album_art: string | null;
  preview_url: string;
}

export async function createRoom(userId: string, username: string) {
  const res = await fetch(`${API_URL}/rooms`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ user_id: userId, username }),
  });
  if (!res.ok) throw new Error("Failed to create room");
  return res.json() as Promise<{ room_code: string; host_id: string }>;
}

export async function joinRoom(
  roomCode: string,
  userId: string,
  username: string
) {
  const res = await fetch(`${API_URL}/rooms/${roomCode}/join`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ user_id: userId, username }),
  });
  if (!res.ok) throw new Error("Room not found or game already started");
  return res.json();
}

export async function searchTracks(query: string): Promise<Track[]> {
  const res = await fetch(
    `${API_URL}/search?q=${encodeURIComponent(query)}&limit=8`
  );
  if (!res.ok) throw new Error("Search failed");
  const data = await res.json();
  return data.tracks;
}
