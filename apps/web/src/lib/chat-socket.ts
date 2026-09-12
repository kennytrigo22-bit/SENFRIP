"use client";

import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { apiProxy } from "./api";

// Un seul socket partagé par onglet (badge non-lus dans le header, liste des
// conversations, fil ouvert peuvent tous s'y abonner) — évite une connexion
// par composant. Le ticket court terme (voir ChatService.signWsTicket) est
// récupéré via apiProxy juste avant chaque tentative de connexion.
let sharedSocket: Socket | null = null;
let connectPromise: Promise<Socket> | null = null;

async function connectSocket(): Promise<Socket> {
  if (sharedSocket?.connected) return sharedSocket;
  if (connectPromise) return connectPromise;

  connectPromise = (async () => {
    const { ticket } = await apiProxy("/chat/ws-ticket", { method: "POST" });
    const socket = io(process.env.NEXT_PUBLIC_API_URL, {
      auth: { ticket },
      transports: ["websocket", "polling"],
    });
    sharedSocket = socket;
    return new Promise<Socket>((resolve, reject) => {
      socket.once("connect", () => resolve(socket));
      socket.once("connect_error", (err) => reject(err));
    });
  })().finally(() => {
    connectPromise = null;
  });

  return connectPromise;
}

export function useChatSocket() {
  const [connected, setConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    let cancelled = false;
    connectSocket()
      .then((socket) => {
        if (cancelled) return;
        socketRef.current = socket;
        setConnected(socket.connected);
        socket.on("connect", () => setConnected(true));
        socket.on("disconnect", () => setConnected(false));
      })
      .catch(() => setConnected(false));

    return () => {
      cancelled = true;
    };
  }, []);

  function joinConversation(conversationId: string): Promise<{ success?: true; error?: string }> {
    return new Promise((resolve) => {
      socketRef.current?.emit("joinConversation", { conversationId }, resolve);
    });
  }

  // Uniquement du texte : les offres passent par makeOffer/respondToOffer
  // (le serveur impose le type TEXT sur cet événement, cf. ChatGateway).
  function sendMessage(payload: {
    conversationId: string;
    text: string;
  }): Promise<{ success?: true; message?: unknown; error?: string }> {
    return new Promise((resolve) => {
      socketRef.current?.emit("sendMessage", payload, resolve);
    });
  }

  function makeOffer(payload: {
    conversationId: string;
    amount: number;
  }): Promise<{ success?: true; message?: unknown; error?: string }> {
    return new Promise((resolve) => {
      socketRef.current?.emit("makeOffer", payload, resolve);
    });
  }

  function respondToOffer(payload: {
    conversationId: string;
    messageId: string;
    accept: boolean;
  }): Promise<{ success?: true; message?: unknown; error?: string }> {
    return new Promise((resolve) => {
      socketRef.current?.emit("respondToOffer", payload, resolve);
    });
  }

  return { socket: socketRef.current, connected, joinConversation, sendMessage, makeOffer, respondToOffer };
}
