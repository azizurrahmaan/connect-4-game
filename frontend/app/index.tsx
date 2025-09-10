import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, StatusBar, Alert } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import GameScreen from '../components/GameScreen';
import StatsScreen from '../components/StatsScreen';
import HistoryScreen from '../components/HistoryScreen';
import { GameProvider } from '../hooks/useGameStore';

const App = () => {
  const [currentScreen, setCurrentScreen] = React.useState<'menu' | 'game' | 'stats' | 'history'>('menu');
  const [gameMode, setGameMode] = React.useState<'local' | 'ai' | 'online'>('local');

  const startGame = (mode: 'local' | 'ai' | 'online') => {
    setGameMode(mode);
    setCurrentScreen('game');
  };

  const goToMenu = () => {
    setCurrentScreen('menu');
  };

  const renderScreen = () => {
    switch (currentScreen) {
      case 'game':
        return <GameScreen gameMode={gameMode} onBackToMenu={goToMenu} />;
      case 'stats':
        return <StatsScreen onBackToMenu={goToMenu} />;
      case 'history':
        return <HistoryScreen onBackToMenu={goToMenu} />;
      default:
        return (
          <View style={styles.menuContainer}>
            <Text style={styles.title}>Connect 4</Text>
            <Text style={styles.subtitle}>Choose your game mode</Text>
            
            <View style={styles.buttonContainer}>
              <TouchableOpacity
                style={[styles.button, styles.primaryButton]}
                onPress={() => startGame('local')}
              >
                <Text style={styles.buttonText}>Local Multiplayer</Text>
                <Text style={styles.buttonSubtext}>Play with a friend</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.button, styles.secondaryButton]}
                onPress={() => startGame('ai')}
              >
                <Text style={styles.buttonText}>VS Computer</Text>
                <Text style={styles.buttonSubtext}>Challenge the AI</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.button, styles.accentButton]}
                onPress={() => startGame('online')}
              >
                <Text style={styles.buttonText}>Online Multiplayer</Text>
                <Text style={styles.buttonSubtext}>Play with friends online</Text>
              </TouchableOpacity>

              <View style={styles.statsRow}>
                <TouchableOpacity
                  style={[styles.smallButton, styles.statsButton]}
                  onPress={() => setCurrentScreen('stats')}
                >
                  <Text style={styles.smallButtonText}>Statistics</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.smallButton, styles.historyButton]}
                  onPress={() => setCurrentScreen('history')}
                >
                  <Text style={styles.smallButtonText}>Game History</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        );
    }
  };

  return (
    <GameProvider>
      <SafeAreaProvider>
        <StatusBar barStyle="light-content" backgroundColor="#1a1a2e" />
        <SafeAreaView style={styles.container}>
          {renderScreen()}
        </SafeAreaView>
      </SafeAreaProvider>
    </GameProvider>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a2e',
  },
  menuContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  title: {
    fontSize: 42,
    fontWeight: 'bold',
    color: '#00d4aa',
    marginBottom: 8,
    textShadowColor: 'rgba(0, 212, 170, 0.3)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 10,
  },
  subtitle: {
    fontSize: 18,
    color: '#8892b0',
    marginBottom: 40,
  },
  buttonContainer: {
    width: '100%',
    maxWidth: 320,
  },
  button: {
    padding: 20,
    borderRadius: 15,
    marginBottom: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 8,
  },
  primaryButton: {
    backgroundColor: '#00d4aa',
  },
  secondaryButton: {
    backgroundColor: '#ff6b6b',
  },
  accentButton: {
    backgroundColor: '#4ecdc4',
  },
  buttonText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  buttonSubtext: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
  },
  smallButton: {
    flex: 1,
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginHorizontal: 6,
  },
  statsButton: {
    backgroundColor: '#16213e',
    borderWidth: 1,
    borderColor: '#00d4aa',
  },
  historyButton: {
    backgroundColor: '#16213e',
    borderWidth: 1,
    borderColor: '#ff6b6b',
  },
  smallButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
});

export default App;