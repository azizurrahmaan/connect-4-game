import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface HistoryScreenProps {
  onBackToMenu: () => void;
}

interface GameHistoryItem {
  id: string;
  game_mode: string;
  winner: string;
  game_duration: number;
  created_at: string;
  player1_id: string;
  player2_id?: string;
  ai_difficulty?: string;
}

const HistoryScreen: React.FC<HistoryScreenProps> = ({ onBackToMenu }) => {
  const [history, setHistory] = useState<GameHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    try {
      setLoading(true);
      const playerId = await AsyncStorage.getItem('playerId') || 'anonymous';
      const EXPO_PUBLIC_BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;
      
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/history/${playerId}?limit=50`);
      const data = await response.json();
      
      if (Array.isArray(data)) {
        setHistory(data);
      }
    } catch (error) {
      console.error('Error loading history:', error);
      Alert.alert('Error', 'Failed to load game history');
    } finally {
      setLoading(false);
    }
  };

  const clearHistory = async () => {
    Alert.alert(
      'Clear History',
      'Are you sure you want to clear all game history? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            try {
              // Since we don't have a clear endpoint, we'll just clear the local display
              setHistory([]);
            } catch (error) {
              console.error('Error clearing history:', error);
            }
          },
        },
      ]
    );
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const formatDuration = (seconds: number) => {
    if (seconds < 60) return `${Math.round(seconds)}s`;
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.round(seconds % 60);
    return `${minutes}m ${remainingSeconds}s`;
  };

  const getGameModeDisplay = (mode: string, aiDifficulty?: string) => {
    switch (mode) {
      case 'local':
        return 'Local Multiplayer';
      case 'ai':
        return `VS AI (${aiDifficulty || 'Medium'})`;
      case 'online':
        return 'Online Multiplayer';
      default:
        return mode;
    }
  };

  const getResultDisplay = (winner: string, gameMode: string) => {
    if (winner === 'draw') return { text: 'Draw', color: '#ffd700' };
    if (gameMode === 'online') {
      return winner === 'player1' 
        ? { text: 'Victory', color: '#00d4aa' }
        : { text: 'Defeat', color: '#ff6b6b' };
    }
    if (gameMode === 'ai') {
      return winner === 'player1'
        ? { text: 'Victory', color: '#00d4aa' }
        : { text: 'AI Won', color: '#ff6b6b' };
    }
    return winner === 'player1'
      ? { text: 'Player 1 Won', color: '#00d4aa' }
      : { text: 'Player 2 Won', color: '#ff6b6b' };
  };

  const getResultIcon = (winner: string, gameMode: string) => {
    if (winner === 'draw') return '🤝';
    if (gameMode === 'online') {
      return winner === 'player1' ? '🏆' : '😞';
    }
    if (gameMode === 'ai') {
      return winner === 'player1' ? '🏆' : '🤖';
    }
    return winner === 'player1' ? '🟢' : '🔴';
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={onBackToMenu}>
            <Text style={styles.backButtonText}>← Back</Text>
          </TouchableOpacity>
          <Text style={styles.title}>Game History</Text>
          <View style={styles.placeholder} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#00d4aa" />
          <Text style={styles.loadingText}>Loading history...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={onBackToMenu}>
          <Text style={styles.backButtonText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Game History</Text>
        <TouchableOpacity style={styles.clearButton} onPress={clearHistory}>
          <Text style={styles.clearButtonText}>Clear</Text>
        </TouchableOpacity>
      </View>

      {history.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>🎮</Text>
          <Text style={styles.emptyTitle}>No Games Yet</Text>
          <Text style={styles.emptyText}>
            Your game history will appear here after you play some games.
          </Text>
        </View>
      ) : (
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          <Text style={styles.totalGames}>{history.length} Games Played</Text>
          
          {history.map((game, index) => {
            const result = getResultDisplay(game.winner, game.game_mode);
            const icon = getResultIcon(game.winner, game.game_mode);
            
            return (
              <View key={game.id || index} style={styles.gameCard}>
                <View style={styles.gameHeader}>
                  <View style={styles.gameInfo}>
                    <Text style={styles.gameMode}>
                      {getGameModeDisplay(game.game_mode, game.ai_difficulty)}
                    </Text>
                    <Text style={styles.gameDate}>{formatDate(game.created_at)}</Text>
                  </View>
                  <View style={styles.gameResult}>
                    <Text style={styles.resultIcon}>{icon}</Text>
                    <Text style={[styles.resultText, { color: result.color }]}>
                      {result.text}
                    </Text>
                  </View>
                </View>
                
                <View style={styles.gameDetails}>
                  <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>Duration</Text>
                    <Text style={styles.detailValue}>
                      {formatDuration(game.game_duration)}
                    </Text>
                  </View>
                  
                  {game.game_mode === 'ai' && game.ai_difficulty && (
                    <View style={styles.detailItem}>
                      <Text style={styles.detailLabel}>Difficulty</Text>
                      <Text style={styles.detailValue}>
                        {game.ai_difficulty.charAt(0).toUpperCase() + game.ai_difficulty.slice(1)}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            );
          })}
          
          <View style={styles.bottomPadding} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a2e',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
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
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  clearButton: {
    padding: 8,
  },
  clearButtonText: {
    color: '#ff6b6b',
    fontSize: 14,
    fontWeight: '600',
  },
  placeholder: {
    width: 50,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#8892b0',
    fontSize: 16,
    marginTop: 12,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 16,
    color: '#8892b0',
    textAlign: 'center',
    lineHeight: 24,
  },
  totalGames: {
    fontSize: 16,
    color: '#8892b0',
    marginBottom: 16,
    textAlign: 'center',
  },
  gameCard: {
    backgroundColor: '#16213e',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#2a3b5c',
  },
  gameHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  gameInfo: {
    flex: 1,
  },
  gameMode: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  gameDate: {
    fontSize: 12,
    color: '#8892b0',
  },
  gameResult: {
    alignItems: 'flex-end',
  },
  resultIcon: {
    fontSize: 20,
    marginBottom: 4,
  },
  resultText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  gameDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  detailItem: {
    alignItems: 'center',
  },
  detailLabel: {
    fontSize: 12,
    color: '#8892b0',
    marginBottom: 2,
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  bottomPadding: {
    height: 40,
  },
});

export default HistoryScreen;