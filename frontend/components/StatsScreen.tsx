import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width: screenWidth } = Dimensions.get('window');

interface StatsScreenProps {
  onBackToMenu: () => void;
}

interface PlayerStats {
  gamesPlayed: number;
  gamesWon: number;
  gamesLost: number;
  gamesDrawn: number;
  totalMoves: number;
  averageGameTime: number;
}

const StatsScreen: React.FC<StatsScreenProps> = ({ onBackToMenu }) => {
  const [stats, setStats] = useState<PlayerStats>({
    gamesPlayed: 0,
    gamesWon: 0,
    gamesLost: 0,
    gamesDrawn: 0,
    totalMoves: 0,
    averageGameTime: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      setLoading(true);
      const playerId = await AsyncStorage.getItem('playerId') || 'anonymous';
      const EXPO_PUBLIC_BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;
      
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/stats/${playerId}`);
      const data = await response.json();
      
      if (data) {
        setStats({
          gamesPlayed: data.games_played || 0,
          gamesWon: data.games_won || 0,
          gamesLost: data.games_lost || 0,
          gamesDrawn: data.games_drawn || 0,
          totalMoves: data.total_moves || 0,
          averageGameTime: data.average_game_time || 0,
        });
      }
    } catch (error) {
      console.error('Error loading stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const clearStats = async () => {
    try {
      const playerId = await AsyncStorage.getItem('playerId') || 'anonymous';
      const EXPO_PUBLIC_BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;
      
      const resetStats = {
        games_played: 0,
        games_won: 0,
        games_lost: 0,
        games_drawn: 0,
        total_moves: 0,
        average_game_time: 0,
      };

      await fetch(`${EXPO_PUBLIC_BACKEND_URL}/stats/${playerId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(resetStats),
      });

      setStats({
        gamesPlayed: 0,
        gamesWon: 0,
        gamesLost: 0,
        gamesDrawn: 0,
        totalMoves: 0,
        averageGameTime: 0,
      });
    } catch (error) {
      console.error('Error clearing stats:', error);
    }
  };

  const getWinRate = () => {
    if (stats.gamesPlayed === 0) return 0;
    return Math.round((stats.gamesWon / stats.gamesPlayed) * 100);
  };

  const getLossRate = () => {
    if (stats.gamesPlayed === 0) return 0;
    return Math.round((stats.gamesLost / stats.gamesPlayed) * 100);
  };

  const getDrawRate = () => {
    if (stats.gamesPlayed === 0) return 0;
    return Math.round((stats.gamesDrawn / stats.gamesPlayed) * 100);
  };

  const formatTime = (seconds: number) => {
    if (seconds < 60) return `${Math.round(seconds)}s`;
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.round(seconds % 60);
    return `${minutes}m ${remainingSeconds}s`;
  };

  const StatCard: React.FC<{ title: string; value: string | number; color: string; subtitle?: string }> = ({
    title,
    value,
    color,
    subtitle,
  }) => (
    <View style={[styles.statCard, { borderLeftColor: color }]}>
      <Text style={styles.statTitle}>{title}</Text>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      {subtitle && <Text style={styles.statSubtitle}>{subtitle}</Text>}
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={onBackToMenu}>
            <Text style={styles.backButtonText}>← Back</Text>
          </TouchableOpacity>
          <Text style={styles.title}>Statistics</Text>
          <View style={styles.placeholder} />
        </View>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading statistics...</Text>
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
        <Text style={styles.title}>Statistics</Text>
        <TouchableOpacity style={styles.clearButton} onPress={clearStats}>
          <Text style={styles.clearButtonText}>Clear</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.overview}>
          <Text style={styles.sectionTitle}>Game Overview</Text>
          <View style={styles.overviewCard}>
            <View style={styles.overviewItem}>
              <Text style={styles.overviewValue}>{stats.gamesPlayed}</Text>
              <Text style={styles.overviewLabel}>Games Played</Text>
            </View>
            <View style={styles.overviewItem}>
              <Text style={[styles.overviewValue, { color: '#00d4aa' }]}>{getWinRate()}%</Text>
              <Text style={styles.overviewLabel}>Win Rate</Text>
            </View>
            <View style={styles.overviewItem}>
              <Text style={styles.overviewValue}>{stats.totalMoves}</Text>
              <Text style={styles.overviewLabel}>Total Moves</Text>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Game Results</Text>
          <View style={styles.statsGrid}>
            <StatCard
              title="Games Won"
              value={stats.gamesWon}
              color="#00d4aa"
              subtitle={`${getWinRate()}% of games`}
            />
            <StatCard
              title="Games Lost"
              value={stats.gamesLost}
              color="#ff6b6b"
              subtitle={`${getLossRate()}% of games`}
            />
            <StatCard
              title="Games Drawn"
              value={stats.gamesDrawn}
              color="#ffd700"
              subtitle={`${getDrawRate()}% of games`}
            />
            <StatCard
              title="Average Game Time"
              value={formatTime(stats.averageGameTime)}
              color="#4ecdc4"
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Performance Insights</Text>
          <View style={styles.insightCard}>
            <Text style={styles.insightText}>
              {stats.gamesPlayed === 0
                ? "Start playing to see your performance insights!"
                : getWinRate() >= 60
                ? "🏆 Excellent performance! You're dominating the game!"
                : getWinRate() >= 40
                ? "👍 Good performance! Keep practicing to improve!"
                : "💪 Keep playing to improve your win rate!"}
            </Text>
          </View>
        </View>

        <View style={styles.achievements}>
          <Text style={styles.sectionTitle}>Achievements</Text>
          <View style={styles.achievementsList}>
            <View style={[styles.achievement, stats.gamesPlayed >= 1 && styles.achievementUnlocked]}>
              <Text style={styles.achievementText}>🎮 First Game</Text>
              <Text style={styles.achievementDesc}>Play your first game</Text>
            </View>
            <View style={[styles.achievement, stats.gamesWon >= 1 && styles.achievementUnlocked]}>
              <Text style={styles.achievementText}>🏅 First Victory</Text>
              <Text style={styles.achievementDesc}>Win your first game</Text>
            </View>
            <View style={[styles.achievement, stats.gamesPlayed >= 10 && styles.achievementUnlocked]}>
              <Text style={styles.achievementText}>🔥 Dedicated Player</Text>
              <Text style={styles.achievementDesc}>Play 10 games</Text>
            </View>
            <View style={[styles.achievement, stats.gamesWon >= 5 && styles.achievementUnlocked]}>
              <Text style={styles.achievementText}>⭐ Rising Star</Text>
              <Text style={styles.achievementDesc}>Win 5 games</Text>
            </View>
            <View style={[styles.achievement, getWinRate() >= 70 && stats.gamesPlayed >= 5 && styles.achievementUnlocked]}>
              <Text style={styles.achievementText}>👑 Champion</Text>
              <Text style={styles.achievementDesc}>Maintain 70% win rate (5+ games)</Text>
            </View>
          </View>
        </View>
      </ScrollView>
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
  },
  overview: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 12,
  },
  overviewCard: {
    backgroundColor: '#16213e',
    borderRadius: 15,
    padding: 20,
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  overviewItem: {
    alignItems: 'center',
  },
  overviewValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  overviewLabel: {
    fontSize: 12,
    color: '#8892b0',
    textAlign: 'center',
  },
  section: {
    marginBottom: 24,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  statCard: {
    backgroundColor: '#16213e',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    width: '48%',
    borderLeftWidth: 4,
  },
  statTitle: {
    fontSize: 14,
    color: '#8892b0',
    marginBottom: 8,
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  statSubtitle: {
    fontSize: 12,
    color: '#8892b0',
  },
  insightCard: {
    backgroundColor: '#16213e',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#00d4aa',
  },
  insightText: {
    color: '#00d4aa',
    fontSize: 14,
    textAlign: 'center',
    fontWeight: '500',
  },
  achievements: {
    marginBottom: 40,
  },
  achievementsList: {
    gap: 8,
  },
  achievement: {
    backgroundColor: '#16213e',
    borderRadius: 12,
    padding: 16,
    opacity: 0.4,
    borderWidth: 1,
    borderColor: '#2a3b5c',
  },
  achievementUnlocked: {
    opacity: 1,
    borderColor: '#00d4aa',
  },
  achievementText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  achievementDesc: {
    fontSize: 12,
    color: '#8892b0',
  },
});

export default StatsScreen;