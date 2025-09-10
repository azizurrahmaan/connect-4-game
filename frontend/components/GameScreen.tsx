import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Animated,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import GameBoard from './GameBoard';
import { useGameStore } from '../hooks/useGameStore';
import { Audio } from 'expo-av';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width: screenWidth } = Dimensions.get('window');
const EXPO_PUBLIC_BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface GameScreenProps {
  gameMode: 'local' | 'ai' | 'online';
  onBackToMenu: () => void;
}

const GameScreen: React.FC<GameScreenProps> = ({ gameMode, onBackToMenu }) => {
  const {
    board,
    currentPlayer,
    winner,
    gameOver,
    isLoading,
    initializeGame,
    makeMove,
    resetGame,
    makeAIMove,
    setAIDifficulty,
    aiDifficulty,
  } = useGameStore();

  // Online multiplayer state
  const [roomId, setRoomId] = useState<string>('');
  const [playerNumber, setPlayerNumber] = useState<number>(1);
  const [opponentName, setOpponentName] = useState<string>('');
  const [isConnecting, setIsConnecting] = useState(false);
  const [playerId, setPlayerId] = useState<string>('');
  const [gameState, setGameState] = useState<any>(null);
  
  // Sound effects
  const [moveSound, setMoveSound] = useState<Audio.Sound | null>(null);
  const [winSound, setWinSound] = useState<Audio.Sound | null>(null);

  // Animation
  const bounceAnim = new Animated.Value(1);
  
  // Polling refs
  const pollingInterval = useRef<NodeJS.Timeout | null>(null);
  const matchmakingInterval = useRef<NodeJS.Timeout | null>(null);

  // Initialize game and sounds
  useEffect(() => {
    initializeGame(gameMode);
    initializePlayer();
    loadSounds();

    if (gameMode === 'online') {
      setupOnlineMultiplayer();
    }

    return () => {
      cleanup();
    };
  }, [gameMode]);

  // Handle AI moves
  useEffect(() => {
    if (gameMode === 'ai' && currentPlayer === 2 && !gameOver && !isLoading) {
      const timer = setTimeout(() => {
        makeAIMove();
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [currentPlayer, gameMode, gameOver, isLoading]);

  // Play win sound when game is over
  useEffect(() => {
    if (gameOver && winner && winSound) {
      winSound.replayAsync();
    }
  }, [gameOver, winner, winSound]);

  const initializePlayer = async () => {
    let id = await AsyncStorage.getItem('playerId');
    if (!id) {
      id = `player_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      await AsyncStorage.setItem('playerId', id);
    }
    setPlayerId(id);
  };

  const loadSounds = async () => {
    try {
      // We'll create simple beep sounds using frequency instead of loading external files
      // For now, we'll skip sound loading to avoid external dependencies
      console.log('Sound loading skipped for demo');
    } catch (error) {
      console.log('Error loading sounds:', error);
    }
  };

  const cleanup = () => {
    if (pollingInterval.current) {
      clearInterval(pollingInterval.current);
    }
    if (matchmakingInterval.current) {
      clearInterval(matchmakingInterval.current);
    }
    if (moveSound) {
      moveSound.unloadAsync();
    }
    if (winSound) {
      winSound.unloadAsync();
    }
  };

  const setupOnlineMultiplayer = async () => {
    if (!playerId) {
      setTimeout(setupOnlineMultiplayer, 100);
      return;
    }

    setIsConnecting(true);
    
    try {
      // Join matchmaking queue
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/multiplayer/join`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          player_id: playerId,
          player_name: `Player_${playerId.slice(-6)}`,
        }),
      });

      const data = await response.json();
      
      if (data.status === 'matched') {
        // Matched immediately
        setRoomId(data.room_id);
        setPlayerNumber(data.player_number);
        setOpponentName(data.opponent_name);
        setIsConnecting(false);
        startGamePolling(data.room_id);
      } else if (data.status === 'waiting') {
        // Start polling for match
        startMatchmakingPolling();
      }
    } catch (error) {
      console.error('Error joining multiplayer:', error);
      Alert.alert('Connection Error', 'Failed to connect to multiplayer service.');
      setIsConnecting(false);
    }
  };

  const startMatchmakingPolling = () => {
    matchmakingInterval.current = setInterval(async () => {
      try {
        const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/multiplayer/check-match/${playerId}`);
        const data = await response.json();
        
        if (data.status === 'matched') {
          if (matchmakingInterval.current) {
            clearInterval(matchmakingInterval.current);
          }
          
          setRoomId(data.room_id);
          setPlayerNumber(data.player_number);
          setOpponentName(data.opponent_name);
          setIsConnecting(false);
          startGamePolling(data.room_id);
        }
      } catch (error) {
        console.error('Error checking match status:', error);
      }
    }, 2000);
  };

  const startGamePolling = (roomId: string) => {
    pollingInterval.current = setInterval(async () => {
      try {
        const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/multiplayer/room/${roomId}`);
        
        if (response.ok) {
          const roomData = await response.json();
          setGameState(roomData);
          
          // Update local game state based on server state
          useGameStore.getState().updateFromServer(roomData);
        } else if (response.status === 404) {
          // Room not found, opponent might have left
          if (pollingInterval.current) {
            clearInterval(pollingInterval.current);
          }
          Alert.alert('Game Ended', 'Your opponent has left the game.', [
            { text: 'Back to Menu', onPress: onBackToMenu }
          ]);
        }
      } catch (error) {
        console.error('Error polling game state:', error);
      }
    }, 1500);
  };

  const handleMove = useCallback(async (column: number) => {
    if (gameMode === 'online') {
      // Online multiplayer move
      if (!roomId || currentPlayer !== playerNumber) {
        return;
      }

      try {
        const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/multiplayer/move`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            room_id: roomId,
            player_id: playerId,
            column,
          }),
        });

        if (response.ok) {
          const data = await response.json();
          if (data.success) {
            setGameState(data.game_state);
            useGameStore.getState().updateFromServer(data.game_state);
          }
        } else {
          const errorData = await response.json();
          Alert.alert('Invalid Move', errorData.detail || 'Move not allowed');
        }
      } catch (error) {
        console.error('Error making move:', error);
        Alert.alert('Connection Error', 'Failed to make move');
      }
    } else {
      // Local or AI game
      const success = await makeMove(column);
      if (success && moveSound) {
        // Play move sound if available
        console.log('Move made successfully');
      }
    }

    // Bounce animation
    Animated.sequence([
      Animated.timing(bounceAnim, {
        toValue: 0.9,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(bounceAnim, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      }),
    ]).start();
  }, [gameMode, roomId, currentPlayer, playerNumber, playerId, makeMove, moveSound, bounceAnim]);

  const handleRestart = () => {
    Alert.alert(
      'Restart Game',
      'Are you sure you want to start a new game?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Restart', 
          onPress: () => {
            cleanup();
            resetGame();
            if (gameMode === 'online') {
              setupOnlineMultiplayer();
            }
          }
        }
      ]
    );
  };

  const handleBackToMenu = () => {
    if (gameMode === 'online' && roomId) {
      // Leave the multiplayer game
      fetch(`${EXPO_PUBLIC_BACKEND_URL}/multiplayer/leave/${roomId}/${playerId}`, {
        method: 'DELETE',
      });
    }
    cleanup();
    onBackToMenu();
  };

  const handleDifficultyChange = (difficulty: 'easy' | 'medium' | 'hard') => {
    setAIDifficulty(difficulty);
  };

  const getStatusText = () => {
    if (isConnecting) return 'Finding opponent...';
    if (gameMode === 'online' && !roomId) return 'Waiting for opponent...';
    if (gameOver) {
      if (winner === null) return 'Game Draw!';
      if (gameMode === 'online') {
        return winner === playerNumber ? 'You Win!' : 'You Lose!';
      }
      return `Player ${winner} Wins!`;
    }
    if (gameMode === 'online') {
      return currentPlayer === playerNumber ? 'Your Turn' : `${opponentName}'s Turn`;
    }
    if (gameMode === 'ai') {
      return currentPlayer === 1 ? 'Your Turn' : 'AI Thinking...';
    }
    return `Player ${currentPlayer}'s Turn`;
  };

  const getStatusColor = () => {
    if (gameOver) {
      if (winner === null) return '#ffd700';
      if (gameMode === 'online') {
        return winner === playerNumber ? '#00d4aa' : '#ff6b6b';
      }
      return winner === 1 ? '#00d4aa' : '#ff6b6b';
    }
    return currentPlayer === 1 ? '#00d4aa' : '#ff6b6b';
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={handleBackToMenu}
        >
          <Text style={styles.backButtonText}>← Back</Text>
        </TouchableOpacity>

        <View style={styles.statusContainer}>
          <Text style={[styles.statusText, { color: getStatusColor() }]}>
            {getStatusText()}
          </Text>
          {gameMode === 'online' && opponentName && (
            <Text style={styles.opponentText}>vs {opponentName}</Text>
          )}
        </View>

        <TouchableOpacity
          style={styles.restartButton}
          onPress={handleRestart}
        >
          <Text style={styles.restartButtonText}>⟲</Text>
        </TouchableOpacity>
      </View>

      {gameMode === 'ai' && (
        <View style={styles.difficultyContainer}>
          <Text style={styles.difficultyLabel}>Difficulty:</Text>
          {['easy', 'medium', 'hard'].map((diff) => (
            <TouchableOpacity
              key={diff}
              style={[
                styles.difficultyButton,
                aiDifficulty === diff && styles.activeDifficultyButton
              ]}
              onPress={() => handleDifficultyChange(diff as 'easy' | 'medium' | 'hard')}
            >
              <Text style={[
                styles.difficultyButtonText,
                aiDifficulty === diff && styles.activeDifficultyButtonText
              ]}>
                {diff.charAt(0).toUpperCase() + diff.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <Animated.View style={[styles.gameContainer, { transform: [{ scale: bounceAnim }] }]}>
        <GameBoard board={board} onColumnPress={handleMove} />
      </Animated.View>

      {(isLoading || isConnecting) && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#00d4aa" />
          <Text style={styles.loadingText}>
            {isConnecting ? 'Finding opponent...' : 'Thinking...'}
          </Text>
        </View>
      )}

      {gameOver && (
        <View style={styles.gameOverContainer}>
          <Text style={[styles.gameOverText, { color: getStatusColor() }]}>
            {getStatusText()}
          </Text>
          <TouchableOpacity
            style={styles.playAgainButton}
            onPress={handleRestart}
          >
            <Text style={styles.playAgainButtonText}>Play Again</Text>
          </TouchableOpacity>
        </View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a2e',
    paddingHorizontal: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
  },
  backButton: {
    padding: 8,
  },
  backButtonText: {
    color: '#8892b0',
    fontSize: 16,
    fontWeight: '600',
  },
  statusContainer: {
    alignItems: 'center',
  },
  statusText: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  opponentText: {
    fontSize: 12,
    color: '#8892b0',
    marginTop: 2,
  },
  restartButton: {
    padding: 8,
  },
  restartButtonText: {
    color: '#8892b0',
    fontSize: 20,
  },
  difficultyContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    paddingHorizontal: 16,
  },
  difficultyLabel: {
    color: '#8892b0',
    fontSize: 14,
    marginRight: 12,
  },
  difficultyButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginHorizontal: 4,
    borderRadius: 15,
    backgroundColor: '#16213e',
    borderWidth: 1,
    borderColor: '#2a3b5c',
  },
  activeDifficultyButton: {
    backgroundColor: '#00d4aa',
    borderColor: '#00d4aa',
  },
  difficultyButtonText: {
    color: '#8892b0',
    fontSize: 12,
    fontWeight: '600',
  },
  activeDifficultyButtonText: {
    color: '#fff',
  },
  gameContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingContainer: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: [{ translateX: -50 }, { translateY: -50 }],
    alignItems: 'center',
  },
  loadingText: {
    color: '#8892b0',
    marginTop: 8,
    fontSize: 14,
  },
  gameOverContainer: {
    position: 'absolute',
    bottom: 100,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  gameOverText: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  playAgainButton: {
    backgroundColor: '#00d4aa',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 25,
  },
  playAgainButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default GameScreen;