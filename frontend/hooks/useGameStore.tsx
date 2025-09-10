import React, { createContext, useContext, useReducer, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const EXPO_PUBLIC_BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface GameState {
  board: number[][];
  currentPlayer: number;
  winner: number | null;
  gameOver: boolean;
  gameMode: 'local' | 'ai' | 'online';
  isLoading: boolean;
  aiDifficulty: 'easy' | 'medium' | 'hard';
  playerStats: {
    gamesPlayed: number;
    gamesWon: number;
    gamesLost: number;
    gamesDrawn: number;
  };
}

type GameAction =
  | { type: 'INITIALIZE_GAME'; payload: { gameMode: 'local' | 'ai' | 'online' } }
  | { type: 'MAKE_MOVE'; payload: { column: number; player: number } }
  | { type: 'SET_WINNER'; payload: { winner: number | null } }
  | { type: 'RESET_GAME' }
  | { type: 'SET_LOADING'; payload: { isLoading: boolean } }
  | { type: 'SET_AI_DIFFICULTY'; payload: { difficulty: 'easy' | 'medium' | 'hard' } }
  | { type: 'UPDATE_FROM_SERVER'; payload: any }
  | { type: 'UPDATE_STATS'; payload: { stats: any } };

const initialState: GameState = {
  board: Array(6).fill(null).map(() => Array(7).fill(0)),
  currentPlayer: 1,
  winner: null,
  gameOver: false,
  gameMode: 'local',
  isLoading: false,
  aiDifficulty: 'medium',
  playerStats: {
    gamesPlayed: 0,
    gamesWon: 0,
    gamesLost: 0,
    gamesDrawn: 0,
  },
};

const gameReducer = (state: GameState, action: GameAction): GameState => {
  switch (action.type) {
    case 'INITIALIZE_GAME':
      return {
        ...initialState,
        gameMode: action.payload.gameMode,
        aiDifficulty: state.aiDifficulty,
        playerStats: state.playerStats,
      };

    case 'MAKE_MOVE':
      const { column, player } = action.payload;
      const newBoard = state.board.map(row => [...row]);
      
      // Find the lowest available row in the column
      let targetRow = -1;
      for (let row = 5; row >= 0; row--) {
        if (newBoard[row][column] === 0) {
          targetRow = row;
          break;
        }
      }

      if (targetRow === -1) {
        return state; // Column is full
      }

      newBoard[targetRow][column] = player;

      // Check for winner
      const winner = checkWinner(newBoard);
      const gameOver = winner !== null || isBoardFull(newBoard);

      return {
        ...state,
        board: newBoard,
        currentPlayer: gameOver ? state.currentPlayer : (player === 1 ? 2 : 1),
        winner,
        gameOver,
      };

    case 'SET_WINNER':
      return {
        ...state,
        winner: action.payload.winner,
        gameOver: true,
      };

    case 'RESET_GAME':
      return {
        ...state,
        board: Array(6).fill(null).map(() => Array(7).fill(0)),
        currentPlayer: 1,
        winner: null,
        gameOver: false,
        isLoading: false,
      };

    case 'SET_LOADING':
      return {
        ...state,
        isLoading: action.payload.isLoading,
      };

    case 'SET_AI_DIFFICULTY':
      return {
        ...state,
        aiDifficulty: action.payload.difficulty,
      };

    case 'UPDATE_FROM_SERVER':
      const { board: serverBoard, current_player, winner: serverWinner, game_over } = action.payload;
      return {
        ...state,
        board: serverBoard || state.board,
        currentPlayer: current_player || state.currentPlayer,
        winner: serverWinner || state.winner,
        gameOver: game_over || state.gameOver,
      };

    case 'UPDATE_STATS':
      return {
        ...state,
        playerStats: action.payload.stats,
      };

    default:
      return state;
  }
};

// Helper functions
const checkWinner = (board: number[][]): number | null => {
  const rows = board.length;
  const cols = board[0].length;

  // Check horizontal
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols - 3; col++) {
      if (board[row][col] !== 0) {
        if (
          board[row][col] === board[row][col + 1] &&
          board[row][col] === board[row][col + 2] &&
          board[row][col] === board[row][col + 3]
        ) {
          return board[row][col];
        }
      }
    }
  }

  // Check vertical
  for (let col = 0; col < cols; col++) {
    for (let row = 0; row < rows - 3; row++) {
      if (board[row][col] !== 0) {
        if (
          board[row][col] === board[row + 1][col] &&
          board[row][col] === board[row + 2][col] &&
          board[row][col] === board[row + 3][col]
        ) {
          return board[row][col];
        }
      }
    }
  }

  // Check positive diagonal
  for (let row = 0; row < rows - 3; row++) {
    for (let col = 0; col < cols - 3; col++) {
      if (board[row][col] !== 0) {
        if (
          board[row][col] === board[row + 1][col + 1] &&
          board[row][col] === board[row + 2][col + 2] &&
          board[row][col] === board[row + 3][col + 3]
        ) {
          return board[row][col];
        }
      }
    }
  }

  // Check negative diagonal
  for (let row = 3; row < rows; row++) {
    for (let col = 0; col < cols - 3; col++) {
      if (board[row][col] !== 0) {
        if (
          board[row][col] === board[row - 1][col + 1] &&
          board[row][col] === board[row - 2][col + 2] &&
          board[row][col] === board[row - 3][col + 3]
        ) {
          return board[row][col];
        }
      }
    }
  }

  return null;
};

const isBoardFull = (board: number[][]): boolean => {
  return board[0].every(cell => cell !== 0);
};

interface GameContextType {
  state: GameState;
  initializeGame: (gameMode: 'local' | 'ai' | 'online') => void;
  makeMove: (column: number) => Promise<boolean>;
  resetGame: () => void;
  makeAIMove: () => Promise<void>;
  setAIDifficulty: (difficulty: 'easy' | 'medium' | 'hard') => void;
  updateFromServer: (data: any) => void;
  loadStats: () => Promise<void>;
  saveGameResult: (winner: number | null) => Promise<void>;
}

const GameContext = createContext<GameContextType | undefined>(undefined);

export const GameProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(gameReducer, initialState);

  const initializeGame = (gameMode: 'local' | 'ai' | 'online') => {
    dispatch({ type: 'INITIALIZE_GAME', payload: { gameMode } });
  };

  const makeMove = async (column: number): Promise<boolean> => {
    if (state.gameOver || state.board[0][column] !== 0) {
      return false;
    }

    dispatch({ type: 'MAKE_MOVE', payload: { column, player: state.currentPlayer } });
    return true;
  };

  const resetGame = () => {
    dispatch({ type: 'RESET_GAME' });
  };

  const makeAIMove = async () => {
    if (state.gameOver || state.currentPlayer !== 2) {
      return;
    }

    dispatch({ type: 'SET_LOADING', payload: { isLoading: true } });

    try {
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/ai-move`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          board: state.board,
          difficulty: state.aiDifficulty,
        }),
      });

      const data = await response.json();
      
      if (data.column !== undefined) {
        dispatch({ type: 'MAKE_MOVE', payload: { column: data.column, player: 2 } });
      }
    } catch (error) {
      console.error('Error getting AI move:', error);
    } finally {
      dispatch({ type: 'SET_LOADING', payload: { isLoading: false } });
    }
  };

  const setAIDifficulty = (difficulty: 'easy' | 'medium' | 'hard') => {
    dispatch({ type: 'SET_AI_DIFFICULTY', payload: { difficulty } });
  };

  const updateFromServer = (data: any) => {
    dispatch({ type: 'UPDATE_FROM_SERVER', payload: data });
  };

  const loadStats = async () => {
    try {
      const playerId = await AsyncStorage.getItem('playerId') || 'anonymous';
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/stats/${playerId}`);
      const stats = await response.json();
      dispatch({ type: 'UPDATE_STATS', payload: { stats } });
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  };

  const saveGameResult = async (winner: number | null) => {
    try {
      const playerId = await AsyncStorage.getItem('playerId') || 'anonymous';
      
      // Update local stats
      const updatedStats = { ...state.playerStats };
      updatedStats.gamesPlayed++;
      
      if (winner === 1) {
        updatedStats.gamesWon++;
      } else if (winner === 2) {
        updatedStats.gamesLost++;
      } else {
        updatedStats.gamesDrawn++;
      }

      // Save to server
      await fetch(`${EXPO_PUBLIC_BACKEND_URL}/stats/${playerId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updatedStats),
      });

      dispatch({ type: 'UPDATE_STATS', payload: { stats: updatedStats } });
    } catch (error) {
      console.error('Error saving game result:', error);
    }
  };

  const contextValue: GameContextType = {
    state,
    initializeGame,
    makeMove,
    resetGame,
    makeAIMove,
    setAIDifficulty,
    updateFromServer,
    loadStats,
    saveGameResult,
  };

  return (
    <GameContext.Provider value={contextValue}>
      {children}
    </GameContext.Provider>
  );
};

export const useGameStore = () => {
  const context = useContext(GameContext);
  if (!context) {
    throw new Error('useGameStore must be used within a GameProvider');
  }
  
  return {
    ...context.state,
    initializeGame: context.initializeGame,
    makeMove: context.makeMove,
    resetGame: context.resetGame,
    makeAIMove: context.makeAIMove,
    setAIDifficulty: context.setAIDifficulty,
    updateFromServer: context.updateFromServer,
    loadStats: context.loadStats,
    saveGameResult: context.saveGameResult,
  };
};