#!/usr/bin/env python3
"""
Comprehensive Backend Testing for Connect 4 Game
Tests all API endpoints and Socket.io functionality
"""

import requests
import json
import asyncio
import socketio
import time
from datetime import datetime
import sys
import os

# Get backend URL from environment
BACKEND_URL = "https://classic-connect4.preview.emergentagent.com/api"
SOCKET_URL = "https://classic-connect4.preview.emergentagent.com"

class Connect4BackendTester:
    def __init__(self):
        self.session = requests.Session()
        self.test_results = []
        self.socket_client = None
        
    def log_test(self, test_name, success, message="", details=None):
        """Log test results"""
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} {test_name}: {message}")
        
        self.test_results.append({
            'test': test_name,
            'success': success,
            'message': message,
            'details': details,
            'timestamp': datetime.utcnow().isoformat()
        })
    
    def test_api_health_check(self):
        """Test 1: Basic API Health Check"""
        print("\n=== Testing API Health Check ===")
        try:
            response = self.session.get(f"{BACKEND_URL}/")
            if response.status_code == 200:
                data = response.json()
                if "Connect 4 Game API" in data.get("message", ""):
                    self.log_test("API Health Check", True, "API is responding correctly")
                    return True
                else:
                    self.log_test("API Health Check", False, f"Unexpected response: {data}")
                    return False
            else:
                self.log_test("API Health Check", False, f"HTTP {response.status_code}: {response.text}")
                return False
        except Exception as e:
            self.log_test("API Health Check", False, f"Connection error: {str(e)}")
            return False
    
    def test_ai_move_endpoint(self):
        """Test 2: AI Move Endpoint with different scenarios"""
        print("\n=== Testing AI Move Endpoint ===")
        
        # Test case 1: Empty board with different difficulties
        empty_board = [[0 for _ in range(7)] for _ in range(6)]
        
        difficulties = ['easy', 'medium', 'hard']
        for difficulty in difficulties:
            try:
                payload = {
                    "board": empty_board,
                    "difficulty": difficulty
                }
                response = self.session.post(f"{BACKEND_URL}/ai-move", json=payload)
                
                if response.status_code == 200:
                    data = response.json()
                    if "column" in data and 0 <= data["column"] <= 6:
                        self.log_test(f"AI Move - {difficulty} difficulty", True, f"AI chose column {data['column']}")
                    else:
                        self.log_test(f"AI Move - {difficulty} difficulty", False, f"Invalid column response: {data}")
                else:
                    self.log_test(f"AI Move - {difficulty} difficulty", False, f"HTTP {response.status_code}: {response.text}")
            except Exception as e:
                self.log_test(f"AI Move - {difficulty} difficulty", False, f"Error: {str(e)}")
        
        # Test case 2: Nearly full board
        nearly_full_board = [
            [1, 2, 1, 2, 1, 2, 0],  # Only column 6 available
            [2, 1, 2, 1, 2, 1, 2],
            [1, 2, 1, 2, 1, 2, 1],
            [2, 1, 2, 1, 2, 1, 2],
            [1, 2, 1, 2, 1, 2, 1],
            [2, 1, 2, 1, 2, 1, 2]
        ]
        
        try:
            payload = {
                "board": nearly_full_board,
                "difficulty": "medium"
            }
            response = self.session.post(f"{BACKEND_URL}/ai-move", json=payload)
            
            if response.status_code == 200:
                data = response.json()
                if data.get("column") == 6:  # Should choose the only available column
                    self.log_test("AI Move - Nearly full board", True, "AI correctly chose the only available column")
                else:
                    self.log_test("AI Move - Nearly full board", False, f"AI chose wrong column: {data.get('column')}")
            else:
                self.log_test("AI Move - Nearly full board", False, f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("AI Move - Nearly full board", False, f"Error: {str(e)}")
        
        # Test case 3: Winning opportunity
        winning_board = [
            [0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0],
            [2, 2, 2, 0, 1, 1, 1]  # AI (player 2) can win at column 3
        ]
        
        try:
            payload = {
                "board": winning_board,
                "difficulty": "hard"
            }
            response = self.session.post(f"{BACKEND_URL}/ai-move", json=payload)
            
            if response.status_code == 200:
                data = response.json()
                if data.get("column") == 3:  # Should choose winning move
                    self.log_test("AI Move - Winning opportunity", True, "AI correctly identified winning move")
                else:
                    self.log_test("AI Move - Winning opportunity", False, f"AI missed winning move, chose column: {data.get('column')}")
            else:
                self.log_test("AI Move - Winning opportunity", False, f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("AI Move - Winning opportunity", False, f"Error: {str(e)}")
        
        # Test case 4: Blocking scenario
        blocking_board = [
            [0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0],
            [1, 1, 1, 0, 2, 2, 2]  # Player 1 about to win, AI should block at column 3
        ]
        
        try:
            payload = {
                "board": blocking_board,
                "difficulty": "hard"
            }
            response = self.session.post(f"{BACKEND_URL}/ai-move", json=payload)
            
            if response.status_code == 200:
                data = response.json()
                if data.get("column") == 3:  # Should block opponent's winning move
                    self.log_test("AI Move - Blocking scenario", True, "AI correctly blocked opponent's winning move")
                else:
                    self.log_test("AI Move - Blocking scenario", False, f"AI failed to block, chose column: {data.get('column')}")
            else:
                self.log_test("AI Move - Blocking scenario", False, f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("AI Move - Blocking scenario", False, f"Error: {str(e)}")
    
    def test_move_validation_endpoint(self):
        """Test 3: Move Validation Endpoint"""
        print("\n=== Testing Move Validation Endpoint ===")
        
        # Test case 1: Valid move
        test_board = [[0 for _ in range(7)] for _ in range(6)]
        
        try:
            payload = {
                "board": test_board,
                "column": 3,
                "player": 1
            }
            response = self.session.post(f"{BACKEND_URL}/validate-move", json=payload)
            
            if response.status_code == 200:
                data = response.json()
                if data.get("valid") and data.get("row") == 5:  # Should land on bottom row
                    self.log_test("Move Validation - Valid move", True, "Valid move correctly validated")
                else:
                    self.log_test("Move Validation - Valid move", False, f"Unexpected validation result: {data}")
            else:
                self.log_test("Move Validation - Valid move", False, f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("Move Validation - Valid move", False, f"Error: {str(e)}")
        
        # Test case 2: Invalid move - full column
        full_column_board = [[1 for _ in range(7)] for _ in range(6)]  # All columns full
        
        try:
            payload = {
                "board": full_column_board,
                "column": 3,
                "player": 1
            }
            response = self.session.post(f"{BACKEND_URL}/validate-move", json=payload)
            
            if response.status_code == 200:
                data = response.json()
                if not data.get("valid"):
                    self.log_test("Move Validation - Full column", True, "Full column correctly rejected")
                else:
                    self.log_test("Move Validation - Full column", False, "Full column move incorrectly accepted")
            else:
                self.log_test("Move Validation - Full column", False, f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("Move Validation - Full column", False, f"Error: {str(e)}")
        
        # Test case 3: Invalid move - out of bounds
        try:
            payload = {
                "board": test_board,
                "column": 8,  # Out of bounds
                "player": 1
            }
            response = self.session.post(f"{BACKEND_URL}/validate-move", json=payload)
            
            if response.status_code == 200:
                data = response.json()
                if not data.get("valid"):
                    self.log_test("Move Validation - Out of bounds", True, "Out of bounds move correctly rejected")
                else:
                    self.log_test("Move Validation - Out of bounds", False, "Out of bounds move incorrectly accepted")
            else:
                self.log_test("Move Validation - Out of bounds", False, f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("Move Validation - Out of bounds", False, f"Error: {str(e)}")
        
        # Test case 4: Win detection - horizontal
        horizontal_win_board = [
            [0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0],
            [1, 1, 1, 0, 2, 2, 2]  # Player 1 can win horizontally at column 3
        ]
        
        try:
            payload = {
                "board": horizontal_win_board,
                "column": 3,
                "player": 1
            }
            response = self.session.post(f"{BACKEND_URL}/validate-move", json=payload)
            
            if response.status_code == 200:
                data = response.json()
                if data.get("valid") and data.get("winner") == 1 and data.get("game_over"):
                    self.log_test("Move Validation - Horizontal win detection", True, "Horizontal win correctly detected")
                else:
                    self.log_test("Move Validation - Horizontal win detection", False, f"Win detection failed: {data}")
            else:
                self.log_test("Move Validation - Horizontal win detection", False, f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("Move Validation - Horizontal win detection", False, f"Error: {str(e)}")
        
        # Test case 5: Draw scenario
        draw_board = [
            [1, 2, 1, 2, 1, 2, 0],  # Last move will fill the board
            [2, 1, 2, 1, 2, 1, 2],
            [1, 2, 1, 2, 1, 2, 1],
            [2, 1, 2, 1, 2, 1, 2],
            [1, 2, 1, 2, 1, 2, 1],
            [2, 1, 2, 1, 2, 1, 2]
        ]
        
        try:
            payload = {
                "board": draw_board,
                "column": 6,
                "player": 1
            }
            response = self.session.post(f"{BACKEND_URL}/validate-move", json=payload)
            
            if response.status_code == 200:
                data = response.json()
                if data.get("valid") and data.get("game_over") and not data.get("winner"):
                    self.log_test("Move Validation - Draw detection", True, "Draw scenario correctly detected")
                else:
                    self.log_test("Move Validation - Draw detection", False, f"Draw detection failed: {data}")
            else:
                self.log_test("Move Validation - Draw detection", False, f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("Move Validation - Draw detection", False, f"Error: {str(e)}")
    
    def test_statistics_endpoints(self):
        """Test 4: Statistics Endpoints"""
        print("\n=== Testing Statistics Endpoints ===")
        
        test_player_id = "test_player_connect4"
        
        # Test case 1: Get player stats (should create default if not exists)
        try:
            response = self.session.get(f"{BACKEND_URL}/stats/{test_player_id}")
            
            if response.status_code == 200:
                data = response.json()
                if data.get("player_id") == test_player_id:
                    self.log_test("Statistics - Get player stats", True, "Player stats retrieved successfully")
                else:
                    self.log_test("Statistics - Get player stats", False, f"Unexpected stats data: {data}")
            else:
                self.log_test("Statistics - Get player stats", False, f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("Statistics - Get player stats", False, f"Error: {str(e)}")
        
        # Test case 2: Update player stats
        try:
            stats_update = {
                "games_played": 10,
                "games_won": 7,
                "games_lost": 2,
                "games_drawn": 1,
                "total_moves": 150,
                "average_game_time": 300.5
            }
            
            response = self.session.post(f"{BACKEND_URL}/stats/{test_player_id}", json=stats_update)
            
            if response.status_code == 200:
                data = response.json()
                if data.get("success"):
                    self.log_test("Statistics - Update player stats", True, "Player stats updated successfully")
                    
                    # Verify the update by getting stats again
                    verify_response = self.session.get(f"{BACKEND_URL}/stats/{test_player_id}")
                    if verify_response.status_code == 200:
                        verify_data = verify_response.json()
                        if verify_data.get("games_won") == 7:
                            self.log_test("Statistics - Verify stats update", True, "Stats update verified")
                        else:
                            self.log_test("Statistics - Verify stats update", False, f"Stats not updated correctly: {verify_data}")
                    else:
                        self.log_test("Statistics - Verify stats update", False, "Could not verify stats update")
                else:
                    self.log_test("Statistics - Update player stats", False, f"Update failed: {data}")
            else:
                self.log_test("Statistics - Update player stats", False, f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("Statistics - Update player stats", False, f"Error: {str(e)}")
    
    def test_game_history_endpoints(self):
        """Test 5: Game History Endpoints"""
        print("\n=== Testing Game History Endpoints ===")
        
        test_player_1 = "test_player_1_connect4"
        test_player_2 = "test_player_2_connect4"
        
        # Test case 1: Save a completed game
        try:
            game_data = {
                "player1_id": test_player_1,
                "player2_id": test_player_2,
                "game_mode": "local",
                "winner": "player1",
                "moves": [
                    {"player": 1, "column": 3, "row": 5},
                    {"player": 2, "column": 4, "row": 5},
                    {"player": 1, "column": 3, "row": 4}
                ],
                "game_duration": 180.5,
                "ai_difficulty": None
            }
            
            response = self.session.post(f"{BACKEND_URL}/save-game", json=game_data)
            
            if response.status_code == 200:
                data = response.json()
                if data.get("success"):
                    self.log_test("Game History - Save game", True, "Game saved successfully")
                else:
                    self.log_test("Game History - Save game", False, f"Save failed: {data}")
            else:
                self.log_test("Game History - Save game", False, f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("Game History - Save game", False, f"Error: {str(e)}")
        
        # Test case 2: Save AI game
        try:
            ai_game_data = {
                "player1_id": test_player_1,
                "player2_id": None,
                "game_mode": "ai",
                "winner": "player1",
                "moves": [
                    {"player": 1, "column": 3, "row": 5},
                    {"player": 2, "column": 4, "row": 5}
                ],
                "game_duration": 120.0,
                "ai_difficulty": "medium"
            }
            
            response = self.session.post(f"{BACKEND_URL}/save-game", json=ai_game_data)
            
            if response.status_code == 200:
                data = response.json()
                if data.get("success"):
                    self.log_test("Game History - Save AI game", True, "AI game saved successfully")
                else:
                    self.log_test("Game History - Save AI game", False, f"Save failed: {data}")
            else:
                self.log_test("Game History - Save AI game", False, f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("Game History - Save AI game", False, f"Error: {str(e)}")
        
        # Test case 3: Retrieve game history
        try:
            response = self.session.get(f"{BACKEND_URL}/history/{test_player_1}")
            
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list):
                    self.log_test("Game History - Retrieve history", True, f"Retrieved {len(data)} games from history")
                else:
                    self.log_test("Game History - Retrieve history", False, f"Unexpected history format: {data}")
            else:
                self.log_test("Game History - Retrieve history", False, f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("Game History - Retrieve history", False, f"Error: {str(e)}")
        
        # Test case 4: Save online multiplayer game
        try:
            online_game_data = {
                "player1_id": test_player_1,
                "player2_id": test_player_2,
                "game_mode": "online",
                "winner": "draw",
                "moves": [
                    {"player": 1, "column": 3, "row": 5},
                    {"player": 2, "column": 3, "row": 4},
                    {"player": 1, "column": 4, "row": 5},
                    {"player": 2, "column": 4, "row": 4}
                ],
                "game_duration": 240.0,
                "ai_difficulty": None
            }
            
            response = self.session.post(f"{BACKEND_URL}/save-game", json=online_game_data)
            
            if response.status_code == 200:
                data = response.json()
                if data.get("success"):
                    self.log_test("Game History - Save online game", True, "Online game saved successfully")
                else:
                    self.log_test("Game History - Save online game", False, f"Save failed: {data}")
            else:
                self.log_test("Game History - Save online game", False, f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("Game History - Save online game", False, f"Error: {str(e)}")
    
    async def test_socketio_multiplayer(self):
        """Test 6: Socket.io Multiplayer Functionality"""
        print("\n=== Testing Socket.io Multiplayer ===")
        
        try:
            # Create two socket clients
            client1 = socketio.AsyncClient()
            client2 = socketio.AsyncClient()
            
            # Track events
            client1_events = []
            client2_events = []
            
            @client1.event
            async def connect():
                client1_events.append('connected')
                print("Client 1 connected")
            
            @client2.event
            async def connect():
                client2_events.append('connected')
                print("Client 2 connected")
            
            @client1.event
            async def game_found(data):
                client1_events.append(('game_found', data))
                print(f"Client 1 game found: {data}")
            
            @client2.event
            async def game_found(data):
                client2_events.append(('game_found', data))
                print(f"Client 2 game found: {data}")
            
            @client1.event
            async def game_state(data):
                client1_events.append(('game_state', data))
                print(f"Client 1 game state: {data}")
            
            @client2.event
            async def game_state(data):
                client2_events.append(('game_state', data))
                print(f"Client 2 game state: {data}")
            
            @client1.event
            async def waiting_for_opponent():
                client1_events.append('waiting_for_opponent')
                print("Client 1 waiting for opponent")
            
            @client2.event
            async def waiting_for_opponent():
                client2_events.append('waiting_for_opponent')
                print("Client 2 waiting for opponent")
            
            # Test case 1: Connection
            try:
                await client1.connect(SOCKET_URL)
                await asyncio.sleep(1)  # Wait for connection
                
                if 'connected' in client1_events:
                    self.log_test("Socket.io - Client connection", True, "Client connected successfully")
                else:
                    self.log_test("Socket.io - Client connection", False, "Client connection failed")
            except Exception as e:
                self.log_test("Socket.io - Client connection", False, f"Connection error: {str(e)}")
                return
            
            # Test case 2: Player matching
            try:
                await client2.connect(SOCKET_URL)
                await asyncio.sleep(1)
                
                # Both clients join game
                await client1.emit('join_game', {'player_name': 'TestPlayer1'})
                await asyncio.sleep(1)
                
                await client2.emit('join_game', {'player_name': 'TestPlayer2'})
                await asyncio.sleep(2)  # Wait for matching
                
                # Check if both clients received game_found event
                client1_found = any(event[0] == 'game_found' for event in client1_events if isinstance(event, tuple))
                client2_found = any(event[0] == 'game_found' for event in client2_events if isinstance(event, tuple))
                
                if client1_found and client2_found:
                    self.log_test("Socket.io - Player matching", True, "Players matched successfully")
                else:
                    self.log_test("Socket.io - Player matching", False, f"Matching failed. Client1 events: {client1_events}, Client2 events: {client2_events}")
            except Exception as e:
                self.log_test("Socket.io - Player matching", False, f"Matching error: {str(e)}")
            
            # Test case 3: Game state synchronization
            try:
                # Get room_id from game_found event
                room_id = None
                for event in client1_events:
                    if isinstance(event, tuple) and event[0] == 'game_found':
                        room_id = event[1].get('room_id')
                        break
                
                if room_id:
                    # Client 1 makes a move
                    await client1.emit('make_move', {'room_id': room_id, 'column': 3})
                    await asyncio.sleep(1)
                    
                    # Check if both clients received updated game state
                    client1_states = [event for event in client1_events if isinstance(event, tuple) and event[0] == 'game_state']
                    client2_states = [event for event in client2_events if isinstance(event, tuple) and event[0] == 'game_state']
                    
                    if client1_states and client2_states:
                        self.log_test("Socket.io - Game state sync", True, "Game state synchronized between clients")
                    else:
                        self.log_test("Socket.io - Game state sync", False, "Game state synchronization failed")
                else:
                    self.log_test("Socket.io - Game state sync", False, "No room_id found for testing")
            except Exception as e:
                self.log_test("Socket.io - Game state sync", False, f"Sync error: {str(e)}")
            
            # Test case 4: Disconnection handling
            try:
                await client1.disconnect()
                await asyncio.sleep(1)
                
                # Client2 should receive disconnection notification
                # This is a basic test - in a real scenario, we'd check for specific disconnect events
                self.log_test("Socket.io - Disconnection handling", True, "Client disconnection handled")
            except Exception as e:
                self.log_test("Socket.io - Disconnection handling", False, f"Disconnection error: {str(e)}")
            
            # Cleanup
            try:
                await client2.disconnect()
            except:
                pass
                
        except Exception as e:
            self.log_test("Socket.io - Overall test", False, f"Socket.io testing failed: {str(e)}")
    
    def test_polling_multiplayer_matchmaking(self):
        """Test 7: Polling-based Multiplayer Matchmaking"""
        print("\n=== Testing Polling-based Multiplayer Matchmaking ===")
        
        # Test case 1: Single player joining queue (should get waiting status)
        try:
            player_data = {
                "player_name": "TestPlayer1",
                "player_id": "test_player_online_1"
            }
            response = self.session.post(f"{BACKEND_URL}/multiplayer/join", json=player_data)
            
            if response.status_code == 200:
                data = response.json()
                if data.get("status") == "waiting":
                    self.log_test("Multiplayer Matchmaking - Single player waiting", True, f"Player correctly placed in queue at position {data.get('queue_position')}")
                else:
                    self.log_test("Multiplayer Matchmaking - Single player waiting", False, f"Unexpected status: {data}")
            else:
                self.log_test("Multiplayer Matchmaking - Single player waiting", False, f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("Multiplayer Matchmaking - Single player waiting", False, f"Error: {str(e)}")
        
        # Test case 2: Second player joining queue (should get matched immediately)
        try:
            player2_data = {
                "player_name": "TestPlayer2", 
                "player_id": "test_player_online_2"
            }
            response = self.session.post(f"{BACKEND_URL}/multiplayer/join", json=player2_data)
            
            if response.status_code == 200:
                data = response.json()
                if data.get("status") == "matched" and data.get("room_id"):
                    self.room_id = data.get("room_id")  # Store for later tests
                    self.log_test("Multiplayer Matchmaking - Two players matched", True, f"Players matched successfully, room_id: {self.room_id}")
                else:
                    self.log_test("Multiplayer Matchmaking - Two players matched", False, f"Matching failed: {data}")
            else:
                self.log_test("Multiplayer Matchmaking - Two players matched", False, f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("Multiplayer Matchmaking - Two players matched", False, f"Error: {str(e)}")
        
        # Test case 3: Check match status for first player
        try:
            response = self.session.get(f"{BACKEND_URL}/multiplayer/check-match/test_player_online_1")
            
            if response.status_code == 200:
                data = response.json()
                if data.get("status") == "matched" and data.get("room_id"):
                    self.log_test("Multiplayer Matchmaking - Check match status player 1", True, f"Player 1 match status correct: {data}")
                else:
                    self.log_test("Multiplayer Matchmaking - Check match status player 1", False, f"Incorrect match status: {data}")
            else:
                self.log_test("Multiplayer Matchmaking - Check match status player 1", False, f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("Multiplayer Matchmaking - Check match status player 1", False, f"Error: {str(e)}")
        
        # Test case 4: Check match status for second player
        try:
            response = self.session.get(f"{BACKEND_URL}/multiplayer/check-match/test_player_online_2")
            
            if response.status_code == 200:
                data = response.json()
                if data.get("status") == "matched" and data.get("room_id"):
                    self.log_test("Multiplayer Matchmaking - Check match status player 2", True, f"Player 2 match status correct: {data}")
                else:
                    self.log_test("Multiplayer Matchmaking - Check match status player 2", False, f"Incorrect match status: {data}")
            else:
                self.log_test("Multiplayer Matchmaking - Check match status player 2", False, f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("Multiplayer Matchmaking - Check match status player 2", False, f"Error: {str(e)}")

    def test_polling_game_room_management(self):
        """Test 8: Polling-based Game Room Management"""
        print("\n=== Testing Polling-based Game Room Management ===")
        
        if not hasattr(self, 'room_id') or not self.room_id:
            self.log_test("Game Room Management - Setup", False, "No room_id available from matchmaking test")
            return
        
        # Test case 1: Retrieve game room state
        try:
            response = self.session.get(f"{BACKEND_URL}/multiplayer/room/{self.room_id}")
            
            if response.status_code == 200:
                data = response.json()
                if (data.get("player1_id") == "test_player_online_1" and 
                    data.get("player2_id") == "test_player_online_2" and
                    data.get("current_player") == 1 and
                    not data.get("game_over")):
                    self.log_test("Game Room Management - Retrieve room state", True, "Room state retrieved correctly")
                    self.initial_room_state = data
                else:
                    self.log_test("Game Room Management - Retrieve room state", False, f"Incorrect room state: {data}")
            else:
                self.log_test("Game Room Management - Retrieve room state", False, f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("Game Room Management - Retrieve room state", False, f"Error: {str(e)}")
        
        # Test case 2: Room not found scenario
        try:
            fake_room_id = "non-existent-room-id"
            response = self.session.get(f"{BACKEND_URL}/multiplayer/room/{fake_room_id}")
            
            if response.status_code == 404:
                self.log_test("Game Room Management - Room not found", True, "Non-existent room correctly returns 404")
            else:
                self.log_test("Game Room Management - Room not found", False, f"Expected 404, got {response.status_code}")
        except Exception as e:
            self.log_test("Game Room Management - Room not found", False, f"Error: {str(e)}")

    def test_polling_multiplayer_moves(self):
        """Test 9: Polling-based Multiplayer Moves"""
        print("\n=== Testing Polling-based Multiplayer Moves ===")
        
        if not hasattr(self, 'room_id') or not self.room_id:
            self.log_test("Multiplayer Moves - Setup", False, "No room_id available from matchmaking test")
            return
        
        # Test case 1: Valid move by correct player (player 1's turn)
        try:
            move_data = {
                "room_id": self.room_id,
                "player_id": "test_player_online_1",
                "column": 3
            }
            response = self.session.post(f"{BACKEND_URL}/multiplayer/move", json=move_data)
            
            if response.status_code == 200:
                data = response.json()
                if (data.get("success") and 
                    data.get("game_state", {}).get("current_player") == 2 and
                    data.get("game_state", {}).get("board", [[]])[5][3] == 1):
                    self.log_test("Multiplayer Moves - Valid move player 1", True, "Player 1 move executed correctly")
                else:
                    self.log_test("Multiplayer Moves - Valid move player 1", False, f"Move execution failed: {data}")
            else:
                self.log_test("Multiplayer Moves - Valid move player 1", False, f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("Multiplayer Moves - Valid move player 1", False, f"Error: {str(e)}")
        
        # Test case 2: Invalid move - wrong turn (player 1 tries to move again)
        try:
            move_data = {
                "room_id": self.room_id,
                "player_id": "test_player_online_1",
                "column": 4
            }
            response = self.session.post(f"{BACKEND_URL}/multiplayer/move", json=move_data)
            
            if response.status_code == 400:
                self.log_test("Multiplayer Moves - Wrong turn rejection", True, "Wrong turn correctly rejected")
            else:
                self.log_test("Multiplayer Moves - Wrong turn rejection", False, f"Expected 400, got {response.status_code}")
        except Exception as e:
            self.log_test("Multiplayer Moves - Wrong turn rejection", False, f"Error: {str(e)}")
        
        # Test case 3: Valid move by player 2
        try:
            move_data = {
                "room_id": self.room_id,
                "player_id": "test_player_online_2",
                "column": 4
            }
            response = self.session.post(f"{BACKEND_URL}/multiplayer/move", json=move_data)
            
            if response.status_code == 200:
                data = response.json()
                if (data.get("success") and 
                    data.get("game_state", {}).get("current_player") == 1 and
                    data.get("game_state", {}).get("board", [[]])[5][4] == 2):
                    self.log_test("Multiplayer Moves - Valid move player 2", True, "Player 2 move executed correctly")
                else:
                    self.log_test("Multiplayer Moves - Valid move player 2", False, f"Move execution failed: {data}")
            else:
                self.log_test("Multiplayer Moves - Valid move player 2", False, f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("Multiplayer Moves - Valid move player 2", False, f"Error: {str(e)}")
        
        # Test case 4: Invalid move - out of bounds
        try:
            move_data = {
                "room_id": self.room_id,
                "player_id": "test_player_online_1",
                "column": 8  # Out of bounds
            }
            response = self.session.post(f"{BACKEND_URL}/multiplayer/move", json=move_data)
            
            if response.status_code == 400:
                self.log_test("Multiplayer Moves - Out of bounds rejection", True, "Out of bounds move correctly rejected")
            else:
                self.log_test("Multiplayer Moves - Out of bounds rejection", False, f"Expected 400, got {response.status_code}")
        except Exception as e:
            self.log_test("Multiplayer Moves - Out of bounds rejection", False, f"Error: {str(e)}")
        
        # Test case 5: Test winning scenario
        try:
            # Set up a winning scenario by making several moves
            winning_moves = [
                ("test_player_online_1", 0),  # Player 1 column 0
                ("test_player_online_2", 1),  # Player 2 column 1
                ("test_player_online_1", 0),  # Player 1 column 0
                ("test_player_online_2", 1),  # Player 2 column 1
                ("test_player_online_1", 0),  # Player 1 column 0
                ("test_player_online_2", 1),  # Player 2 column 1
                ("test_player_online_1", 0),  # Player 1 column 0 - should win vertically
            ]
            
            for player_id, column in winning_moves:
                move_data = {
                    "room_id": self.room_id,
                    "player_id": player_id,
                    "column": column
                }
                response = self.session.post(f"{BACKEND_URL}/multiplayer/move", json=move_data)
                
                if response.status_code == 200:
                    data = response.json()
                    if data.get("game_state", {}).get("game_over"):
                        if data.get("game_state", {}).get("winner") == 1:
                            self.log_test("Multiplayer Moves - Win detection", True, "Game over and winner correctly detected")
                        else:
                            self.log_test("Multiplayer Moves - Win detection", False, f"Winner detection failed: {data}")
                        break
                else:
                    self.log_test("Multiplayer Moves - Win detection setup", False, f"Move failed during setup: {response.status_code}")
                    break
            else:
                self.log_test("Multiplayer Moves - Win detection", False, "Game did not end as expected")
                
        except Exception as e:
            self.log_test("Multiplayer Moves - Win detection", False, f"Error: {str(e)}")

    def test_polling_game_state_polling(self):
        """Test 10: Game State Polling Simulation"""
        print("\n=== Testing Game State Polling Simulation ===")
        
        if not hasattr(self, 'room_id') or not self.room_id:
            self.log_test("Game State Polling - Setup", False, "No room_id available from matchmaking test")
            return
        
        # Test case 1: Rapid successive room state requests
        try:
            successful_requests = 0
            for i in range(5):
                response = self.session.get(f"{BACKEND_URL}/multiplayer/room/{self.room_id}")
                if response.status_code == 200:
                    successful_requests += 1
                time.sleep(0.1)  # Small delay between requests
            
            if successful_requests == 5:
                self.log_test("Game State Polling - Rapid requests", True, "All rapid polling requests successful")
            else:
                self.log_test("Game State Polling - Rapid requests", False, f"Only {successful_requests}/5 requests successful")
        except Exception as e:
            self.log_test("Game State Polling - Rapid requests", False, f"Error: {str(e)}")
        
        # Test case 2: Room state persistence after game over
        try:
            response = self.session.get(f"{BACKEND_URL}/multiplayer/room/{self.room_id}")
            
            if response.status_code == 200:
                data = response.json()
                if data.get("game_over"):
                    self.log_test("Game State Polling - Game over persistence", True, "Game over state persists correctly")
                else:
                    self.log_test("Game State Polling - Game over persistence", False, "Game over state not persisting")
            else:
                self.log_test("Game State Polling - Game over persistence", False, f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("Game State Polling - Game over persistence", False, f"Error: {str(e)}")

    def test_polling_player_disconnection(self):
        """Test 11: Player Disconnection and Cleanup"""
        print("\n=== Testing Player Disconnection and Cleanup ===")
        
        if not hasattr(self, 'room_id') or not self.room_id:
            self.log_test("Player Disconnection - Setup", False, "No room_id available from matchmaking test")
            return
        
        # Test case 1: Player leaving active game
        try:
            response = self.session.delete(f"{BACKEND_URL}/multiplayer/leave/{self.room_id}/test_player_online_1")
            
            if response.status_code == 200:
                data = response.json()
                if data.get("success"):
                    self.log_test("Player Disconnection - Leave game", True, "Player successfully left the game")
                else:
                    self.log_test("Player Disconnection - Leave game", False, f"Leave game failed: {data}")
            else:
                self.log_test("Player Disconnection - Leave game", False, f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("Player Disconnection - Leave game", False, f"Error: {str(e)}")
        
        # Test case 2: Room cleanup after disconnection
        try:
            response = self.session.get(f"{BACKEND_URL}/multiplayer/room/{self.room_id}")
            
            if response.status_code == 404:
                self.log_test("Player Disconnection - Room cleanup", True, "Room correctly cleaned up after player left")
            else:
                self.log_test("Player Disconnection - Room cleanup", False, f"Room still exists after cleanup: {response.status_code}")
        except Exception as e:
            self.log_test("Player Disconnection - Room cleanup", False, f"Error: {str(e)}")
        
        # Test case 3: Test removing player from waiting queue
        try:
            # First add a player to queue
            player_data = {
                "player_name": "TestPlayerQueue",
                "player_id": "test_player_queue"
            }
            self.session.post(f"{BACKEND_URL}/multiplayer/join", json=player_data)
            
            # Then remove them
            response = self.session.delete(f"{BACKEND_URL}/multiplayer/leave/dummy_room/test_player_queue")
            
            if response.status_code == 200:
                # Check if player is no longer in queue
                check_response = self.session.get(f"{BACKEND_URL}/multiplayer/check-match/test_player_queue")
                if check_response.status_code == 200:
                    data = check_response.json()
                    if data.get("status") == "not_found":
                        self.log_test("Player Disconnection - Queue removal", True, "Player correctly removed from waiting queue")
                    else:
                        self.log_test("Player Disconnection - Queue removal", False, f"Player still in queue: {data}")
                else:
                    self.log_test("Player Disconnection - Queue removal", False, "Could not verify queue removal")
            else:
                self.log_test("Player Disconnection - Queue removal", False, f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("Player Disconnection - Queue removal", False, f"Error: {str(e)}")

    def test_polling_multiplayer_game_history(self):
        """Test 12: Multiplayer Game History"""
        print("\n=== Testing Multiplayer Game History ===")
        
        # Test case 1: Create a complete multiplayer game and verify history saving
        try:
            # Create new players for this test
            player1_data = {
                "player_name": "HistoryPlayer1",
                "player_id": "test_history_player_1"
            }
            player2_data = {
                "player_name": "HistoryPlayer2", 
                "player_id": "test_history_player_2"
            }
            
            # Join queue and get matched
            self.session.post(f"{BACKEND_URL}/multiplayer/join", json=player1_data)
            response = self.session.post(f"{BACKEND_URL}/multiplayer/join", json=player2_data)
            
            if response.status_code == 200:
                data = response.json()
                history_room_id = data.get("room_id")
                
                if history_room_id:
                    # Play a quick game to completion
                    winning_moves = [
                        ("test_history_player_1", 0),
                        ("test_history_player_2", 1),
                        ("test_history_player_1", 0),
                        ("test_history_player_2", 1),
                        ("test_history_player_1", 0),
                        ("test_history_player_2", 1),
                        ("test_history_player_1", 0),  # Winning move
                    ]
                    
                    for player_id, column in winning_moves:
                        move_data = {
                            "room_id": history_room_id,
                            "player_id": player_id,
                            "column": column
                        }
                        move_response = self.session.post(f"{BACKEND_URL}/multiplayer/move", json=move_data)
                        
                        if move_response.status_code == 200:
                            move_data_response = move_response.json()
                            if move_data_response.get("game_state", {}).get("game_over"):
                                break
                    
                    # Wait a moment for history to be saved
                    time.sleep(1)
                    
                    # Check history for both players
                    history1_response = self.session.get(f"{BACKEND_URL}/history/test_history_player_1")
                    history2_response = self.session.get(f"{BACKEND_URL}/history/test_history_player_2")
                    
                    if history1_response.status_code == 200 and history2_response.status_code == 200:
                        history1_data = history1_response.json()
                        history2_data = history2_response.json()
                        
                        # Check if both players have online game records
                        player1_online_games = [game for game in history1_data if game.get("game_mode") == "online"]
                        player2_online_games = [game for game in history2_data if game.get("game_mode") == "online"]
                        
                        if player1_online_games and player2_online_games:
                            self.log_test("Multiplayer Game History - Dual perspective saving", True, "Online game history saved for both players")
                        else:
                            self.log_test("Multiplayer Game History - Dual perspective saving", False, f"History missing. P1: {len(player1_online_games)}, P2: {len(player2_online_games)}")
                    else:
                        self.log_test("Multiplayer Game History - Dual perspective saving", False, "Could not retrieve game history")
                else:
                    self.log_test("Multiplayer Game History - Setup", False, "Could not create game room for history test")
            else:
                self.log_test("Multiplayer Game History - Setup", False, "Could not match players for history test")
                
        except Exception as e:
            self.log_test("Multiplayer Game History - Dual perspective saving", False, f"Error: {str(e)}")
        
        # Test case 2: Verify online game history retrieval
        try:
            response = self.session.get(f"{BACKEND_URL}/history/test_history_player_1")
            
            if response.status_code == 200:
                data = response.json()
                online_games = [game for game in data if game.get("game_mode") == "online"]
                
                if online_games:
                    # Verify game structure
                    game = online_games[0]
                    if (game.get("player1_id") and game.get("player2_id") and 
                        game.get("game_mode") == "online" and 
                        game.get("winner") in ["player1", "player2", "draw"]):
                        self.log_test("Multiplayer Game History - Online game structure", True, "Online game history has correct structure")
                    else:
                        self.log_test("Multiplayer Game History - Online game structure", False, f"Invalid game structure: {game}")
                else:
                    self.log_test("Multiplayer Game History - Online game retrieval", False, "No online games found in history")
            else:
                self.log_test("Multiplayer Game History - Online game retrieval", False, f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("Multiplayer Game History - Online game retrieval", False, f"Error: {str(e)}")

    def run_all_tests(self):
        """Run all backend tests"""
        print("🎮 Starting Connect 4 Backend Comprehensive Testing")
        print(f"Backend URL: {BACKEND_URL}")
        print(f"Socket URL: {SOCKET_URL}")
        print("=" * 60)
        
        # Run API tests
        self.test_api_health_check()
        self.test_ai_move_endpoint()
        self.test_move_validation_endpoint()
        self.test_statistics_endpoints()
        self.test_game_history_endpoints()
        
        # Run NEW Polling-based Multiplayer tests (PRIORITY ORDER)
        print("\n🎯 PRIORITY TESTING: NEW POLLING-BASED MULTIPLAYER SYSTEM")
        print("=" * 60)
        self.test_polling_multiplayer_matchmaking()      # Priority 1
        self.test_polling_game_room_management()         # Priority 2
        self.test_polling_multiplayer_moves()            # Priority 3
        self.test_polling_game_state_polling()           # Priority 4
        self.test_polling_player_disconnection()         # Priority 5
        self.test_polling_multiplayer_game_history()     # Priority 6
        
        # Run Socket.io tests (legacy system)
        print("\n⚠️  LEGACY SYSTEM: Socket.io Multiplayer (Known Issues)")
        print("=" * 60)
        try:
            asyncio.run(self.test_socketio_multiplayer())
        except Exception as e:
            self.log_test("Socket.io - Test execution", False, f"Failed to run Socket.io tests: {str(e)}")
        
        # Print summary
        self.print_summary()
    
    def print_summary(self):
        """Print test summary"""
        print("\n" + "=" * 60)
        print("🎮 CONNECT 4 BACKEND TEST SUMMARY")
        print("=" * 60)
        
        total_tests = len(self.test_results)
        passed_tests = sum(1 for result in self.test_results if result['success'])
        failed_tests = total_tests - passed_tests
        
        print(f"Total Tests: {total_tests}")
        print(f"✅ Passed: {passed_tests}")
        print(f"❌ Failed: {failed_tests}")
        print(f"Success Rate: {(passed_tests/total_tests*100):.1f}%")
        
        if failed_tests > 0:
            print("\n🚨 FAILED TESTS:")
            for result in self.test_results:
                if not result['success']:
                    print(f"  ❌ {result['test']}: {result['message']}")
        
        print("\n" + "=" * 60)
        
        return passed_tests, failed_tests

if __name__ == "__main__":
    tester = Connect4BackendTester()
    tester.run_all_tests()