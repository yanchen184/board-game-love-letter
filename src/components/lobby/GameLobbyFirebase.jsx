import React, { useState, useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import { AnimatePresence } from 'framer-motion';
import gsap from 'gsap';
import authService from '../../services/AuthService';
import { onRoomsChange } from '../../services/roomFeed';
import gameRoomService from '../../services/GameRoomService';
import ActionError from '../game/ActionError';
import CreateRoomModal from './CreateRoomModal';
import LobbyHeader from './LobbyHeader';
import RoomList from './RoomList';

const GameLobby = ({ playerName, onJoinGame, onLogout }) => {
  const [rooms, setRooms] = useState([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState(null);
  const rootRef = useRef(null);

  useEffect(() => {
    const unsubscribe = onRoomsChange((updatedRooms) => {
      setRooms(updatedRooms);
      setLoading(false);
    });

    // 大廳進入動畫：選擇器限定在本元件內，卸載時 revert 還原樣式
    const animation = gsap.context(() => {
      gsap.timeline()
        .from('.lobby-header', {
          y: -100,
          opacity: 0,
          duration: 0.8,
          ease: 'power3.out',
        })
        .from('.room-card', {
          scale: 0,
          opacity: 0,
          duration: 0.5,
          stagger: 0.1,
          ease: 'back.out(1.7)',
        }, '-=0.4');
    }, rootRef);

    return () => {
      animation.revert();
      unsubscribe();
    };
  }, []);

  // 創建房間：建立者成為房主並直接進入等待室
  const handleCreateRoom = async (roomData) => {
    setActionError(null);
    try {
      const roomId = await gameRoomService.createRoom(roomData.name, roomData.maxPlayers);
      setShowCreateModal(false);
      onJoinGame(roomId);
    } catch (error) {
      console.error('❌ Failed to create room:', error);
      setActionError(`創建房間失敗：${error.message}`);
    }
  };

  // 加入房間：人數與狀態由伺服器檢查
  const handleJoinRoom = async (roomId) => {
    setActionError(null);
    try {
      await gameRoomService.joinRoom(roomId);
      onJoinGame(roomId);
    } catch (error) {
      console.error('❌ Failed to join room:', error);
      setActionError(`加入房間失敗：${error.message}`);
    }
  };

  // 登出
  const handleLogout = async () => {
    try {
      await authService.signOut();
      onLogout();
    } catch (error) {
      console.error('❌ Logout failed:', error);
    }
  };

  return (
    <div ref={rootRef} className="min-h-screen bg-gradient-to-br from-royal-cream to-parchment">
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-20 left-10 w-64 h-64 bg-primary-200 rounded-full filter blur-3xl opacity-20 animate-float" />
        <div className="absolute bottom-20 right-10 w-96 h-96 bg-royal-purple rounded-full filter blur-3xl opacity-20 animate-float" style={{ animationDelay: '2s' }} />
      </div>

      <LobbyHeader playerName={playerName} onLogout={handleLogout} />
      {actionError && (
        <div className="container mx-auto px-4 sm:px-6 pt-6">
          <ActionError message={actionError} />
        </div>
      )}

      <div className="container mx-auto px-4 sm:px-6 py-8">
        <RoomList
          rooms={rooms}
          loading={loading}
          onCreate={() => setShowCreateModal(true)}
          onJoin={handleJoinRoom}
        />
      </div>

      <AnimatePresence>
        {showCreateModal && (
          <CreateRoomModal onClose={() => setShowCreateModal(false)} onCreate={handleCreateRoom} />
        )}
      </AnimatePresence>
    </div>
  );
};

GameLobby.propTypes = {
  playerName: PropTypes.string,
  onJoinGame: PropTypes.func.isRequired,
  onLogout: PropTypes.func.isRequired,
};

GameLobby.defaultProps = {
  playerName: '',
};

export default GameLobby;
