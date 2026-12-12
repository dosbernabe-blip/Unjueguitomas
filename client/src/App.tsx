import { MotionConfig } from 'framer-motion';
import { DesconfioCiegoTable } from './components/DesconfioCiegoTable';
import { ElRegaloTable } from './components/ElRegaloTable';
import { GameTable } from './components/GameTable';
import { HomeScreen } from './components/HomeScreen';
import { LobbyScreen } from './components/LobbyScreen';
import { UnoOriginalTable } from './components/UnoOriginalTable';
import { useGameSocket } from './hooks/useGameSocket';
import { useSound } from './hooks/useSound';

export default function App() {
  const {
    connected,
    reconnecting,
    room,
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
  } = useGameSocket();

  const { muted, toggleMute } = useSound();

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
          onToggleMute={toggleMute}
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
            onToggleMute={toggleMute}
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
            onToggleMute={toggleMute}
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
            onToggleMute={toggleMute}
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
            onToggleMute={toggleMute}
            onSendAction={sendAction}
            onRematch={rematch}
            onLeaveRoom={leaveRoom}
          />
        );
    }
  };

  return <MotionConfig reducedMotion="user">{renderScreen()}</MotionConfig>;
}
