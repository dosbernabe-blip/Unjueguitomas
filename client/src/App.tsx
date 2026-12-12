import { useEffect, useRef, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import type { ChatMessage } from '@uno-chamuyo/shared';
import { DesconfioCiegoTable } from './components/DesconfioCiegoTable';
import { ElRegaloTable } from './components/ElRegaloTable';
import { GameTable } from './components/GameTable';
import { HomeScreen } from './components/HomeScreen';
import { LobbyScreen } from './components/LobbyScreen';
import { RoomChat } from './components/RoomChat';
import { UnoOriginalTable } from './components/UnoOriginalTable';
import { useGameSocket } from './hooks/useGameSocket';
import { useSound } from './hooks/useSound';
import { soundEngine } from './utils/sound';

export default function App() {
  const {
    connected,
    reconnecting,
    room,
    chatMessages,
    error,
    savedNickname,
    initialRoomCode,
    clearError,
    createRoom,
    joinRoom,
    leaveRoom,
    selectMode,
    updateUnoConfig,
    startGame,
    rematch,
    sendAction,
    sendChatMessage,
  } = useGameSocket();

  const { muted, toggleMute } = useSound();

  const [chatOpen, setChatOpen] = useState(false);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [toastMessage, setToastMessage] = useState<ChatMessage | null>(null);
  const lastProcessedMsgIdRef = useRef<string | null>(null);
  const initializedChatRef = useRef(false);

  // Reinicia estado visual del chat al cambiar o salir de sala
  const roomCode = room?.code ?? null;
  useEffect(() => {
    setChatOpen(false);
    setUnreadChatCount(0);
    setToastMessage(null);
    lastProcessedMsgIdRef.current = null;
    initializedChatRef.current = false;
  }, [roomCode]);

  // Detecta mensajes entrantes para mostrar toast, badge y sonido sutil
  useEffect(() => {
    if (!room) return;
    const latest = chatMessages[chatMessages.length - 1];
    if (!latest) {
      initializedChatRef.current = true;
      return;
    }

    if (!initializedChatRef.current) {
      initializedChatRef.current = true;
      lastProcessedMsgIdRef.current = latest.id;
      return;
    }

    if (latest.id === lastProcessedMsgIdRef.current) return;
    lastProcessedMsgIdRef.current = latest.id;

    if (latest.playerId === room.myPlayerId || chatOpen) return;

    soundEngine.playChat();
    setUnreadChatCount((c) => c + 1);
    setToastMessage(latest);
  }, [chatMessages, chatOpen, room]);

  // Auto-oculta el toast flotante tras 3.5 segundos
  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => {
      setToastMessage((curr) =>
        curr?.id === toastMessage.id ? null : curr,
      );
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const openChat = () => {
    setChatOpen(true);
    setUnreadChatCount(0);
    setToastMessage(null);
  };

  const renderScreen = () => {
    if (!room) {
      return (
        <HomeScreen
          connected={connected}
          reconnecting={reconnecting}
          savedNickname={savedNickname}
          initialRoomCode={initialRoomCode}
          error={error}
          onCreateRoom={createRoom}
          onJoinRoom={joinRoom}
          onClearError={clearError}
        />
      );
    }

    if (room.status === 'lobby' || !room.game) {
      return (
        <LobbyScreen
          room={room}
          error={error}
          muted={muted}
          unreadChatCount={unreadChatCount}
          onToggleMute={toggleMute}
          onOpenChat={openChat}
          onSelectMode={selectMode}
          onUpdateUnoConfig={updateUnoConfig}
          onStartGame={startGame}
          onLeaveRoom={leaveRoom}
        />
      );
    }

    switch (room.game.mode) {
      case 'igual_o_mas_alto':
        return (
          <GameTable
            room={room}
            game={room.game}
            error={error}
            muted={muted}
            unreadChatCount={unreadChatCount}
            onToggleMute={toggleMute}
            onOpenChat={openChat}
            onSendAction={sendAction}
            onRematch={rematch}
            onLeaveRoom={leaveRoom}
          />
        );
      case 'el_regalo':
        return (
          <ElRegaloTable
            room={room}
            game={room.game}
            error={error}
            muted={muted}
            unreadChatCount={unreadChatCount}
            onToggleMute={toggleMute}
            onOpenChat={openChat}
            onSendAction={sendAction}
            onRematch={rematch}
            onLeaveRoom={leaveRoom}
          />
        );
      case 'desconfio_ciego':
        return (
          <DesconfioCiegoTable
            room={room}
            game={room.game}
            error={error}
            muted={muted}
            unreadChatCount={unreadChatCount}
            onToggleMute={toggleMute}
            onOpenChat={openChat}
            onSendAction={sendAction}
            onRematch={rematch}
            onLeaveRoom={leaveRoom}
          />
        );
      case 'uno_original':
        return (
          <UnoOriginalTable
            room={room}
            game={room.game}
            error={error}
            muted={muted}
            unreadChatCount={unreadChatCount}
            onToggleMute={toggleMute}
            onOpenChat={openChat}
            onSendAction={sendAction}
            onRematch={rematch}
            onLeaveRoom={leaveRoom}
          />
        );
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      {renderScreen()}
      {room && (
        <RoomChat
          open={chatOpen}
          myPlayerId={room.myPlayerId}
          messages={chatMessages}
          toastMessage={toastMessage}
          onDismissToast={() => setToastMessage(null)}
          onOpen={openChat}
          onClose={() => setChatOpen(false)}
          onSend={sendChatMessage}
        />
      )}
    </MotionConfig>
  );
}
