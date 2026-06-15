"use client";
import { useEffect, useRef, useState, useCallback } from "react";

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8000";

export interface Player {
  user_id: string;
  username: string;
  score: number;
  is_connected: boolean;
}

export interface RoundInfo {
  preview_url: string;
  play_at: number;
  artist_name: string;
  round_number: number;
}

export type GameState = "lobby" | "playing" | "round_end" | "game_over";

export function useGameSocket(
  roomCode: string,
  userId: string,
  username: string
) {
  const wsRef = useRef<WebSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const [players, setPlayers] = useState<Player[]>([]);
  const [hostId, setHostId] = useState<string>("");
  const [gameState, setGameState] = useState<GameState>("lobby");
  const [currentRound, setCurrentRound] = useState<RoundInfo | null>(null);
  const [scoreboard, setScoreboard] = useState<Player[]>([]);
  const [lastAnswer, setLastAnswer] = useState<string | null>(null);
  const [myGuessResult, setMyGuessResult] = useState<{
    correct: boolean;
    points: number;
    rank: number | null;
  } | null>(null);

  const send = useCallback((message: object) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(message));
    }
  }, []);

  useEffect(() => {
    const ws = new WebSocket(
      `${WS_URL}/ws/${roomCode}/${userId}/${encodeURIComponent(username)}`
    );
    wsRef.current = ws;

    ws.onopen = () => setConnected(true);
    ws.onclose = () => setConnected(false);

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);

      switch (msg.type) {
        case "player_joined":
          setPlayers(msg.players);
          setHostId(msg.host_id);
          break;

        case "player_left":
          setPlayers(msg.players);
          if (msg.new_host_id) setHostId(msg.new_host_id);
          break;

        case "host_changed":
          setHostId(msg.new_host_id);
          break;

        case "round_starting":
          setCurrentRound({
            preview_url: msg.preview_url,
            play_at: msg.play_at,
            artist_name: msg.artist_name,
            round_number: msg.round_number,
          });
          setMyGuessResult(null);
          setLastAnswer(null);
          setGameState("playing");
          break;

        case "guess_result":
          setScoreboard(msg.scoreboard);
          if (msg.user_id === userId) {
            setMyGuessResult({
              correct: msg.correct,
              points: msg.points,
              rank: msg.rank,
            });
          }
          break;

        case "round_ended":
          setLastAnswer(msg.answer);
          setScoreboard(msg.scoreboard);
          setGameState("round_end");
          break;

        case "game_ended":
          setScoreboard(msg.final_scoreboard);
          setGameState("game_over");
          break;
      }
    };

    return () => ws.close();
  }, [roomCode, userId, username]);

  return {
    connected,
    players,
    hostId,
    gameState,
    currentRound,
    scoreboard,
    lastAnswer,
    myGuessResult,
    send,
  };
}
