import React, { useState, useEffect, useCallback } from 'react';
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
import io from 'socket.io-client';

const { width: screenWidth } = Dimensions.get('window');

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

  const [socket, setSocket] = useState<any>(null);
  const [roomId, setRoomId] = useState<string>('');
  const [playerNumber, setPlayerNumber] = useState<number>(1);
  const [opponentName, setOpponentName] = useState<string>('');
  const [isConnecting, setIsConnecting] = useState(false);
  const [moveSound, setMoveSound] = useState<Audio.Sound | null>(null);
  const [winSound, setWinSound] = useState<Audio.Sound | null>(null);

  const bounceAnim = new Animated.Value(1);

  // Initialize game and sounds
  useEffect(() => {
    initializeGame(gameMode);
    loadSounds();

    if (gameMode === 'online') {
      setupSocketConnection();
    }

    return () => {
      if (socket) {
        socket.disconnect();
      }
      if (moveSound) {
        moveSound.unloadAsync();
      }
      if (winSound) {
        winSound.unloadAsync();
      }
    };
  }, [gameMode]);

  // Handle AI moves
  useEffect(() => {
    if (gameMode === 'ai' && currentPlayer === 2 && !gameOver && !isLoading) {
      const timer = setTimeout(() => {
        makeAIMove();
      }, 1000); // Add delay for better UX
      return () => clearTimeout(timer);
    }
  }, [currentPlayer, gameMode, gameOver, isLoading]);

  // Play win sound when game is over
  useEffect(() => {
    if (gameOver && winner && winSound) {
      winSound.replayAsync();
    }
  }, [gameOver, winner, winSound]);

  const loadSounds = async () => {
    try {
      const { sound: moveAudio } = await Audio.Sound.createAsync(
        { uri: 'https://www.soundjay.com/misc/sounds/bell-ringing-05.wav' },
        { shouldPlay: false }
      );
      const { sound: winAudio } = await Audio.Sound.createAsync(
        { uri: 'https://www.soundjay.com/misc/sounds/success-1.wav' },
        { shouldPlay: false }
      );
      setMoveSound(moveAudio);
      setWinSound(winAudio);
    } catch (error) {
      console.log('Error loading sounds:', error);
    }
  };

  const setupSocketConnection = () => {
    setIsConnecting(true);
    const newSocket = io(process.env.EXPO_PUBLIC_BACKEND_URL?.replace('/api', '') || 'http://localhost:8001');

    newSocket.on('connected', (data) => {
      console.log('Connected to server:', data.sid);
      newSocket.emit('join_game', { player_name: `Player_${Date.now()}` });
    });

    newSocket.on('waiting_for_opponent', () => {
      console.log('Waiting for opponent...');
    });

    newSocket.on('game_found', (data) => {
      setRoomId(data.room_id);
      setPlayerNumber(data.player_number);
      setOpponentName(data.opponent);
      setIsConnecting(false);
    });

    newSocket.on('game_state', (gameState) => {
      // Update local game state with server data
      useGameStore.getState().updateFromServer(gameState);
    });

    newSocket.on('player_disconnected', () => {
      Alert.alert('Opponent Disconnected', 'Your opponent has left the game.', [
        { text: 'Back to Menu', onPress: onBackToMenu }
      ]);
    });

    newSocket.on('error', (data) => {
      Alert.alert('Error', data.message);
    });

    setSocket(newSocket);
  };

  const handleMove = useCallback(async (column: number) => {
    if (gameMode === 'online') {
      // Send move to server
      if (socket && roomId) {
        socket.emit('make_move', { room_id: roomId, column });
      }
    } else {
      // Local or AI game
      const success = await makeMove(column);
      if (success && moveSound) {
        moveSound.replayAsync();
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
  }, [gameMode, socket, roomId, makeMove, moveSound, bounceAnim]);

  const handleRestart = () => {
    Alert.alert(
      'Restart Game',
      'Are you sure you want to start a new game?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Restart', 
          onPress: () => {
            resetGame();
            if (gameMode === 'online' && socket) {
              socket.emit('join_game', { player_name: `Player_${Date.now()}` });
              setIsConnecting(true);
            }
          }
        }
      ]
    );
  };

  const handleDifficultyChange = (difficulty: 'easy' | 'medium' | 'hard') => {
    setAIDifficulty(difficulty);
  };

  const getStatusText = () => {
    if (isConnecting) return 'Connecting to game...';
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
          onPress={onBackToMenu}
        >
          <Text style={styles.backButtonText}>← Back</Text>
        </TouchableOpacity>

        <View style={styles.statusContainer}>
          <Text style={[styles.statusText, { color: getStatusColor() }]}>
            {getStatusText()}
          </Text>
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