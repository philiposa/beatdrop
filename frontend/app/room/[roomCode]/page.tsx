"use client";
import { use, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useGameSocket } from "@/hooks/useGameSocket";
import { searchTracks, Track } from "@/lib/api";

export default function RoomPage({
  params,
}: {
  params: Promise<{ roomCode: string }>;
}) {
  const { roomCode } = use(params);
  const router = useRouter();

  const [userId, setUserId] = useState("");
  const [username, setUsername] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const uid = sessionStorage.getItem("userId");
    const uname = sessionStorage.getItem("username");
    if (!uid || !uname) {
      router.replace("/");
      return;
    }
    setUserId(uid);
    setUsername(uname);
    setReady(true);
  }, [router]);

  if (!ready) return null;

  return <Room roomCode={roomCode} userId={userId} username={username} />;
}

// Connects to the websocket and renders the correct view based on game state

function Room({
  roomCode,
  userId,
  username,
}: {
  roomCode: string;
  userId: string;
  username: string;
}) {
  const {
    connected,
    players,
    hostId,
    gameState,
    currentRound,
    scoreboard,
    lastAnswer,
    myGuessResult,
    send,
  } = useGameSocket(roomCode, userId, username);

  const isHost = userId === hostId;

  if (!connected) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <p className="text-zinc-400">Connecting...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white p-4 max-w-2xl mx-auto">
      <header className="flex items-center justify-between mb-6 pt-4">
        <h1 className="text-2xl font-bold text-white">beatdrop</h1>
        <div className="text-right">
          <p className="text-zinc-400 text-sm">room code</p>
          <p className="font-mono font-bold text-green-400 text-lg tracking-widest">
            {roomCode}
          </p>
        </div>
      </header>

      {gameState === "lobby" && (
        <LobbyView
          players={players}
          hostId={hostId}
          isHost={isHost}
          username={username}
          onStartRound={(track) =>
            send({
              type: "start_round",
              track_id: track.track_id,
              preview_url: track.preview_url,
              track_name: track.track_name,
              artist_name: track.artist_name,
            })
          }
        />
      )}

      {gameState === "playing" && currentRound && (
        <GameView
          round={currentRound}
          players={players}
          scoreboard={scoreboard}
          isHost={isHost}
          myGuessResult={myGuessResult}
          onGuess={(trackName) =>
            send({ type: "submit_guess", text: trackName })
          }
          onEndRound={() => send({ type: "end_round" })}
        />
      )}

      {gameState === "round_end" && (
        <RoundEndView
          answer={lastAnswer}
          scoreboard={scoreboard}
          isHost={isHost}
          onNextRound={(track) =>
            send({
              type: "start_round",
              track_id: track.track_id,
              preview_url: track.preview_url,
              track_name: track.track_name,
              artist_name: track.artist_name,
            })
          }
          onEndGame={() => send({ type: "end_game" })}
        />
      )}

      {gameState === "game_over" && (
        <GameOverView scoreboard={scoreboard} />
      )}
    </div>
  );
}

// Shown before the game starts; host picks a song, others wait

function LobbyView({
  players,
  hostId,
  isHost,
  username,
  onStartRound,
}: {
  players: { user_id: string; username: string; score: number }[];
  hostId: string;
  isHost: boolean;
  username: string;
  onStartRound: (track: Track) => void;
}) {
  return (
    <div className="space-y-6">
      <div className="bg-zinc-900 rounded-2xl p-4">
        <h2 className="text-zinc-400 text-sm mb-3">Players</h2>
        <ul className="space-y-2">
          {players.map((p) => (
            <li key={p.user_id} className="flex items-center gap-2">
              <span className="text-white font-medium">{p.username}</span>
              {p.user_id === hostId && (
                <span className="text-xs bg-green-500 text-black px-2 py-0.5 rounded-full font-semibold">
                  host
                </span>
              )}
              {p.username === username && (
                <span className="text-xs text-zinc-500">(you)</span>
              )}
            </li>
          ))}
        </ul>
      </div>

      {isHost ? (
        <div className="space-y-3">
          <p className="text-zinc-400 text-sm">Pick a song to start</p>
          <TrackSearch onSelect={onStartRound} />
        </div>
      ) : (
        <p className="text-zinc-500 text-center py-8">
          Waiting for the host to pick a song...
        </p>
      )}
    </div>
  );
}

// Clip is playing — players guess, host can end the round early

function GameView({
  round,
  players,
  scoreboard,
  isHost,
  myGuessResult,
  onGuess,
  onEndRound,
}: {
  round: { preview_url: string; play_at: number; artist_name: string; round_number: number };
  players: { user_id: string; username: string }[];
  scoreboard: { user_id: string; username: string; score: number }[];
  isHost: boolean;
  myGuessResult: { correct: boolean; points: number; rank: number | null } | null;
  onGuess: (trackName: string) => void;
  onEndRound: () => void;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // delay playback until play_at so every client starts the clip at the same moment
  useEffect(() => {
    const audio = new Audio(round.preview_url);
    audioRef.current = audio;
    const delay = round.play_at - Date.now();
    const timer = setTimeout(() => audio.play(), Math.max(0, delay));
    return () => {
      clearTimeout(timer);
      audio.pause();
    };
  }, [round.preview_url, round.play_at]);

  return (
    <div className="space-y-6">
      <div className="bg-zinc-900 rounded-2xl p-4 text-center">
        <p className="text-zinc-400 text-sm mb-1">Round {round.round_number}</p>
        <p className="text-white text-lg font-semibold">{round.artist_name}</p>
        <p className="text-zinc-500 text-sm mt-1">🎵 playing now...</p>
      </div>

      {myGuessResult ? (
        <div
          className={`rounded-2xl p-4 text-center ${
            myGuessResult.correct ? "bg-green-900" : "bg-zinc-800"
          }`}
        >
          {myGuessResult.correct ? (
            <>
              <p className="text-green-400 font-bold text-lg">Correct!</p>
              <p className="text-zinc-300 text-sm">
                +{myGuessResult.points} pts · #{myGuessResult.rank}
              </p>
            </>
          ) : (
            <p className="text-zinc-400">Wrong guess — keep listening!</p>
          )}
        </div>
      ) : (
        !isHost && (
          <div className="space-y-2">
            <p className="text-zinc-400 text-sm">What song is this?</p>
            <TrackSearch onSelect={(track) => onGuess(track.track_name)} />
          </div>
        )
      )}

      <Scoreboard scoreboard={scoreboard} />

      {isHost && (
        <button
          className="w-full bg-zinc-700 hover:bg-zinc-600 text-white py-3 rounded-xl font-medium transition-colors"
          onClick={onEndRound}
        >
          End Round
        </button>
      )}
    </div>
  );
}

// Reveals the answer — host picks the next song or ends the game

function RoundEndView({
  answer,
  scoreboard,
  isHost,
  onNextRound,
  onEndGame,
}: {
  answer: string | null;
  scoreboard: { user_id: string; username: string; score: number }[];
  isHost: boolean;
  onNextRound: (track: Track) => void;
  onEndGame: () => void;
}) {
  return (
    <div className="space-y-6">
      <div className="bg-zinc-900 rounded-2xl p-4 text-center">
        <p className="text-zinc-400 text-sm mb-1">The song was</p>
        <p className="text-white text-xl font-bold">{answer}</p>
      </div>

      <Scoreboard scoreboard={scoreboard} />

      {isHost && (
        <div className="space-y-3">
          <p className="text-zinc-400 text-sm">Pick the next song</p>
          <TrackSearch onSelect={onNextRound} />
          <button
            className="w-full bg-zinc-700 hover:bg-zinc-600 text-white py-3 rounded-xl font-medium transition-colors"
            onClick={onEndGame}
          >
            End Game
          </button>
        </div>
      )}

      {!isHost && (
        <p className="text-zinc-500 text-center py-4">
          Waiting for the host to start the next round...
        </p>
      )}
    </div>
  );
}

// Final scoreboard with a winner announcement

function GameOverView({
  scoreboard,
}: {
  scoreboard: { user_id: string; username: string; score: number }[];
}) {
  const router = useRouter();
  return (
    <div className="space-y-6 text-center">
      <h2 className="text-3xl font-bold text-white">Game Over</h2>
      {scoreboard[0] && (
        <p className="text-green-400 text-lg">
          🏆 {scoreboard[0].username} wins!
        </p>
      )}
      <Scoreboard scoreboard={scoreboard} />
      <button
        className="w-full bg-green-500 hover:bg-green-400 text-black font-semibold py-3 rounded-xl transition-colors"
        onClick={() => router.push("/")}
      >
        Back to Home
      </button>
    </div>
  );
}

// Shared components

function Scoreboard({
  scoreboard,
}: {
  scoreboard: { user_id: string; username: string; score: number }[];
}) {
  return (
    <div className="bg-zinc-900 rounded-2xl p-4">
      <h3 className="text-zinc-400 text-sm mb-3">Scoreboard</h3>
      <ul className="space-y-2">
        {scoreboard.map((p, i) => (
          <li key={p.user_id} className="flex items-center justify-between">
            <span className="text-zinc-400 w-6">{i + 1}.</span>
            <span className="text-white flex-1">{p.username}</span>
            <span className="text-green-400 font-mono font-semibold">
              {p.score}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TrackSearch({ onSelect }: { onSelect: (track: Track) => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Track[]>([]);
  const [searching, setSearching] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function handleChange(value: string) {
    setQuery(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!value.trim()) {
      setResults([]);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const tracks = await searchTracks(value);
        setResults(tracks);
      } finally {
        setSearching(false);
      }
    }, 400);
  }

  function handleSelect(track: Track) {
    onSelect(track);
    setQuery("");
    setResults([]);
  }

  return (
    <div className="relative">
      <input
        className="w-full bg-zinc-800 text-white rounded-lg px-4 py-3 placeholder-zinc-500 outline-none focus:ring-2 focus:ring-green-500"
        placeholder="Search for a song..."
        value={query}
        onChange={(e) => handleChange(e.target.value)}
      />
      {searching && (
        <p className="text-zinc-500 text-sm mt-2">Searching...</p>
      )}
      {results.length > 0 && (
        <ul className="absolute z-10 w-full mt-1 bg-zinc-800 rounded-xl overflow-hidden shadow-xl border border-zinc-700">
          {results.map((track) => (
            <li
              key={track.track_id}
              className="flex items-center gap-3 px-4 py-3 hover:bg-zinc-700 cursor-pointer transition-colors"
              onClick={() => handleSelect(track)}
            >
              {track.album_art && (
                <img
                  src={track.album_art}
                  alt=""
                  className="w-10 h-10 rounded object-cover flex-shrink-0"
                />
              )}
              <div className="min-w-0">
                <p className="text-white font-medium truncate">
                  {track.track_name}
                </p>
                <p className="text-zinc-400 text-sm truncate">
                  {track.artist_name}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
