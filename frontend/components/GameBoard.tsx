import React from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Animated,
} from 'react-native';

const { width: screenWidth } = Dimensions.get('window');
const BOARD_WIDTH = Math.min(screenWidth - 40, 350);
const CELL_SIZE = BOARD_WIDTH / 7;

interface GameBoardProps {
  board: number[][];
  onColumnPress: (column: number) => void;
}

const GameBoard: React.FC<GameBoardProps> = ({ board, onColumnPress }) => {
  const [animations] = React.useState(() =>
    Array(6).fill(null).map(() =>
      Array(7).fill(null).map(() => new Animated.Value(0))
    )
  );

  React.useEffect(() => {
    // Animate new pieces
    board.forEach((row, rowIndex) => {
      row.forEach((cell, colIndex) => {
        if (cell !== 0) {
          Animated.spring(animations[rowIndex][colIndex], {
            toValue: 1,
            tension: 100,
            friction: 8,
            useNativeDriver: true,
          }).start();
        } else {
          animations[rowIndex][colIndex].setValue(0);
        }
      });
    });
  }, [board]);

  const renderCell = (row: number, col: number) => {
    const cellValue = board[row][col];
    const animatedValue = animations[row][col];

    return (
      <View key={`${row}-${col}`} style={styles.cellContainer}>
        <View style={styles.cellHole}>
          {cellValue !== 0 && (
            <Animated.View
              style={[
                styles.piece,
                {
                  backgroundColor: cellValue === 1 ? '#00d4aa' : '#ff6b6b',
                  transform: [
                    {
                      scale: animatedValue.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, 1],
                      }),
                    },
                  ],
                },
              ]}
            />
          )}
        </View>
      </View>
    );
  };

  const renderColumn = (colIndex: number) => {
    return (
      <TouchableOpacity
        key={colIndex}
        style={styles.column}
        onPress={() => onColumnPress(colIndex)}
        activeOpacity={0.7}
      >
        {Array(6)
          .fill(null)
          .map((_, rowIndex) => renderCell(rowIndex, colIndex))}
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.board}>
        {Array(7)
          .fill(null)
          .map((_, colIndex) => renderColumn(colIndex))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  board: {
    width: BOARD_WIDTH,
    height: BOARD_WIDTH * (6 / 7),
    backgroundColor: '#16213e',
    borderRadius: 20,
    flexDirection: 'row',
    padding: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 15,
  },
  column: {
    flex: 1,
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  cellContainer: {
    width: CELL_SIZE - 8,
    height: CELL_SIZE - 8,
    margin: 2,
  },
  cellHole: {
    width: '100%',
    height: '100%',
    borderRadius: (CELL_SIZE - 8) / 2,
    backgroundColor: '#0f172a',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#1e293b',
  },
  piece: {
    width: '85%',
    height: '85%',
    borderRadius: (CELL_SIZE - 8) * 0.85 / 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
});

export default GameBoard;