from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timedelta
import asyncio
import json
import random

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# In-memory storage for multiplayer games (in production, use Redis or similar)
game_rooms = {}
waiting_players = []
player_sessions = {}  # Track active player sessions

# AI difficulty levels
AI_DIFFICULTIES = {
    'easy': {'depth': 1, 'randomness': 0.3},
    'medium': {'depth': 3, 'randomness': 0.15},
    'hard': {'depth': 5, 'randomness': 0.05}
}

# Define Models
class GameStats(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    player_id: str
    games_played: int = 0
    games_won: int = 0
    games_lost: int = 0
    games_drawn: int = 0
    total_moves: int = 0
    average_game_time: float = 0.0
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

class GameHistory(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    player1_id: str
    player2_id: Optional[str] = None
    game_mode: str  # 'local', 'ai', 'online'
    winner: Optional[str] = None  # player1, player2, draw
    moves: List[Dict[str, Any]] = []
    game_duration: float = 0.0
    ai_difficulty: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)

class GameMove(BaseModel):
    player: int
    column: int
    row: int
    timestamp: datetime = Field(default_factory=datetime.utcnow)

class PlayerJoinRequest(BaseModel):
    player_name: str
    player_id: str

class GameMoveRequest(BaseModel):
    room_id: str
    player_id: str
    column: int

class GameRoom(BaseModel):
    id: str
    player1_id: str
    player2_id: Optional[str] = None
    player1_name: str
    player2_name: Optional[str] = None
    board: List[List[int]] = Field(default_factory=lambda: [[0 for _ in range(7)] for _ in range(6)])
    current_player: int = 1
    winner: Optional[int] = None
    game_over: bool = False
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    last_activity: datetime = Field(default_factory=datetime.utcnow)

# AI Logic
def evaluate_board(board, player):
    """Evaluate the board for the given player"""
    score = 0
    
    # Check horizontal, vertical and diagonal
    rows, cols = len(board), len(board[0])
    
    # Horizontal check
    for row in range(rows):
        for col in range(cols - 3):
            window = [board[row][col + i] for i in range(4)]
            score += evaluate_window(window, player)
    
    # Vertical check
    for col in range(cols):
        for row in range(rows - 3):
            window = [board[row + i][col] for i in range(4)]
            score += evaluate_window(window, player)
    
    # Positive diagonal
    for row in range(rows - 3):
        for col in range(cols - 3):
            window = [board[row + i][col + i] for i in range(4)]
            score += evaluate_window(window, player)
    
    # Negative diagonal
    for row in range(rows - 3):
        for col in range(3, cols):
            window = [board[row + i][col - i] for i in range(4)]
            score += evaluate_window(window, player)
    
    return score

def evaluate_window(window, player):
    """Evaluate a 4-piece window"""
    score = 0
    opponent = 1 if player == 2 else 2
    
    if window.count(player) == 4:
        score += 100
    elif window.count(player) == 3 and window.count(0) == 1:
        score += 10
    elif window.count(player) == 2 and window.count(0) == 2:
        score += 2
    
    if window.count(opponent) == 3 and window.count(0) == 1:
        score -= 80
        
    return score

def minimax(board, depth, alpha, beta, maximizing_player, player):
    """Minimax algorithm with alpha-beta pruning"""
    valid_columns = [col for col in range(7) if board[0][col] == 0]
    
    winner = check_winner(board)
    if winner == player:
        return (None, 100000)
    elif winner == (1 if player == 2 else 2):
        return (None, -100000)
    elif len(valid_columns) == 0 or depth == 0:
        return (None, evaluate_board(board, player))
    
    if maximizing_player:
        value = -float('inf')
        column = random.choice(valid_columns)
        for col in valid_columns:
            row = get_next_open_row(board, col)
            if row is not None:
                temp_board = [row[:] for row in board]
                temp_board[row][col] = player
                new_score = minimax(temp_board, depth - 1, alpha, beta, False, player)[1]
                if new_score > value:
                    value = new_score
                    column = col
                alpha = max(alpha, value)
                if alpha >= beta:
                    break
        return column, value
    else:
        value = float('inf')
        column = random.choice(valid_columns)
        opponent = 1 if player == 2 else 2
        for col in valid_columns:
            row = get_next_open_row(board, col)
            if row is not None:
                temp_board = [row[:] for row in board]
                temp_board[row][col] = opponent
                new_score = minimax(temp_board, depth - 1, alpha, beta, True, player)[1]
                if new_score < value:
                    value = new_score
                    column = col
                beta = min(beta, value)
                if alpha >= beta:
                    break
        return column, value

def get_ai_move(board, difficulty='medium'):
    """Get AI move based on difficulty"""
    config = AI_DIFFICULTIES.get(difficulty, AI_DIFFICULTIES['medium'])
    
    # Get valid columns first
    valid_columns = [col for col in range(7) if board[0][col] == 0]
    if not valid_columns:
        return None
    
    # Add some randomness for lower difficulties
    if random.random() < config['randomness']:
        return random.choice(valid_columns)
    
    # Use minimax for strategic moves
    column, _ = minimax(board, config['depth'], -float('inf'), float('inf'), True, 2)
    
    # Fallback to random if minimax fails
    if column is None or column not in valid_columns:
        return random.choice(valid_columns)
    
    return column

def get_next_open_row(board, col):
    """Get the next open row in a column"""
    for row in range(5, -1, -1):
        if board[row][col] == 0:
            return row
    return None

def check_winner(board):
    """Check if there's a winner on the board"""
    rows, cols = len(board), len(board[0])
    
    # Check horizontal
    for row in range(rows):
        for col in range(cols - 3):
            if board[row][col] != 0 and all(board[row][col + i] == board[row][col] for i in range(4)):
                return board[row][col]
    
    # Check vertical
    for col in range(cols):
        for row in range(rows - 3):
            if board[row][col] != 0 and all(board[row + i][col] == board[row][col] for i in range(4)):
                return board[row][col]
    
    # Check positive diagonal
    for row in range(rows - 3):
        for col in range(cols - 3):
            if board[row][col] != 0 and all(board[row + i][col + i] == board[row][col] for i in range(4)):
                return board[row][col]
    
    # Check negative diagonal
    for row in range(rows - 3):
        for col in range(3, cols):
            if board[row][col] != 0 and all(board[row + i][col - i] == board[row][col] for i in range(4)):
                return board[row][col]
    
    return None

def is_board_full(board):
    """Check if the board is full"""
    return all(board[0][col] != 0 for col in range(7))

async def cleanup_old_rooms():
    """Cleanup old game rooms and inactive players"""
    current_time = datetime.utcnow()
    rooms_to_remove = []
    
    for room_id, room in game_rooms.items():
        # Remove rooms older than 30 minutes
        if current_time - room['last_activity'] > timedelta(minutes=30):
            rooms_to_remove.append(room_id)
    
    for room_id in rooms_to_remove:
        del game_rooms[room_id]
    
    # Cleanup waiting players older than 5 minutes
    global waiting_players
    waiting_players = [
        player for player in waiting_players
        if current_time - player['timestamp'] < timedelta(minutes=5)
    ]

# Multiplayer API Endpoints
@api_router.post("/multiplayer/join")
async def join_multiplayer_queue(request: PlayerJoinRequest):
    """Join the multiplayer matchmaking queue"""
    await cleanup_old_rooms()
    
    player_info = {
        'player_id': request.player_id,
        'player_name': request.player_name,
        'timestamp': datetime.utcnow()
    }
    
    # Remove player if already in queue
    global waiting_players
    waiting_players = [p for p in waiting_players if p['player_id'] != request.player_id]
    
    # Add to queue
    waiting_players.append(player_info)
    
    # Try to match with another player
    if len(waiting_players) >= 2:
        player1 = waiting_players.pop(0)
        player2 = waiting_players.pop(0)
        
        room_id = str(uuid.uuid4())
        room = GameRoom(
            id=room_id,
            player1_id=player1['player_id'],
            player2_id=player2['player_id'],
            player1_name=player1['player_name'],
            player2_name=player2['player_name']
        )
        
        game_rooms[room_id] = room.dict()
        
        return {
            "status": "matched",
            "room_id": room_id,
            "opponent_name": player2['player_name'],
            "player_number": 1
        }
    else:
        return {"status": "waiting", "queue_position": len(waiting_players)}

@api_router.get("/multiplayer/check-match/{player_id}")
async def check_match_status(player_id: str):
    """Check if player has been matched"""
    await cleanup_old_rooms()
    
    # Check if player is in an active game
    for room_id, room in game_rooms.items():
        if room['player1_id'] == player_id:
            return {
                "status": "matched",
                "room_id": room_id,
                "opponent_name": room.get('player2_name', 'Unknown'),
                "player_number": 1
            }
        elif room['player2_id'] == player_id:
            return {
                "status": "matched", 
                "room_id": room_id,
                "opponent_name": room.get('player1_name', 'Unknown'),
                "player_number": 2
            }
    
    # Check queue position
    for i, player in enumerate(waiting_players):
        if player['player_id'] == player_id:
            return {"status": "waiting", "queue_position": i + 1}
    
    return {"status": "not_found"}

@api_router.get("/multiplayer/room/{room_id}")
async def get_room_state(room_id: str):
    """Get current game room state"""
    if room_id not in game_rooms:
        raise HTTPException(status_code=404, detail="Room not found")
    
    room = game_rooms[room_id]
    room['last_activity'] = datetime.utcnow()
    return room

@api_router.post("/multiplayer/move")
async def make_multiplayer_move(request: GameMoveRequest):
    """Make a move in multiplayer game"""
    if request.room_id not in game_rooms:
        raise HTTPException(status_code=404, detail="Room not found")
    
    room = game_rooms[request.room_id]
    
    # Validate player turn
    player_number = 1 if room['player1_id'] == request.player_id else 2
    if room['current_player'] != player_number:
        raise HTTPException(status_code=400, detail="Not your turn")
    
    # Validate move
    if request.column < 0 or request.column >= 7 or room['board'][0][request.column] != 0:
        raise HTTPException(status_code=400, detail="Invalid move")
    
    # Make the move
    row = get_next_open_row(room['board'], request.column)
    if row is None:
        raise HTTPException(status_code=400, detail="Column is full")
    
    room['board'][row][request.column] = player_number
    
    # Check for winner
    winner = check_winner(room['board'])
    game_over = winner is not None or is_board_full(room['board'])
    
    if game_over:
        room['winner'] = winner
        room['game_over'] = True
    else:
        room['current_player'] = 2 if player_number == 1 else 1
    
    room['last_activity'] = datetime.utcnow()
    room['updated_at'] = datetime.utcnow()
    
    # Save game to history if completed
    if game_over:
        await save_multiplayer_game_history(room)
    
    return {"success": True, "game_state": room}

@api_router.delete("/multiplayer/leave/{room_id}/{player_id}")
async def leave_multiplayer_game(room_id: str, player_id: str):
    """Leave multiplayer game"""
    if room_id in game_rooms:
        del game_rooms[room_id]
    
    # Remove from waiting queue
    global waiting_players
    waiting_players = [p for p in waiting_players if p['player_id'] != player_id]
    
    return {"success": True}

async def save_multiplayer_game_history(room):
    """Save completed multiplayer game to history"""
    winner_str = None
    if room.get('winner'):
        winner_str = "player1" if room['winner'] == 1 else "player2"
    else:
        winner_str = "draw"
    
    # Save for player 1
    game_history1 = GameHistory(
        player1_id=room['player1_id'],
        player2_id=room['player2_id'],
        game_mode='online',
        winner=winner_str,
        game_duration=0.0
    )
    await db.game_history.insert_one(game_history1.dict())
    
    # Save for player 2 (with swapped perspective)
    if room['player2_id']:
        winner_str_p2 = None
        if room.get('winner'):
            winner_str_p2 = "player1" if room['winner'] == 2 else "player2"  # Swap perspective
        else:
            winner_str_p2 = "draw"
            
        game_history2 = GameHistory(
            player1_id=room['player2_id'],
            player2_id=room['player1_id'],
            game_mode='online',
            winner=winner_str_p2,
            game_duration=0.0
        )
        await db.game_history.insert_one(game_history2.dict())

# Original API Routes
@api_router.get("/")
async def root():
    return {"message": "Connect 4 Game API"}

@api_router.post("/ai-move")
async def get_ai_move_endpoint(data: dict):
    """Get AI move for single player mode"""
    board = data.get('board', [])
    difficulty = data.get('difficulty', 'medium')
    
    if not board:
        return {"error": "Board data required"}
    
    try:
        column = get_ai_move(board, difficulty)
        return {"column": column}
    except Exception as e:
        return {"error": str(e)}

@api_router.post("/validate-move")
async def validate_move(data: dict):
    """Validate a move"""
    board = data.get('board', [])
    column = data.get('column')
    player = data.get('player')
    
    if not board or column is None or player is None:
        return {"error": "Missing required data"}
    
    # Check if column is valid and not full
    if column < 0 or column >= 7 or board[0][column] != 0:
        return {"valid": False, "error": "Invalid move"}
    
    # Get the row where piece will land
    row = get_next_open_row(board, column)
    if row is None:
        return {"valid": False, "error": "Column is full"}
    
    # Create new board state
    new_board = [row[:] for row in board]
    new_board[row][column] = player
    
    # Check for winner
    winner = check_winner(new_board)
    game_over = winner is not None or is_board_full(new_board)
    
    return {
        "valid": True,
        "row": row,
        "new_board": new_board,
        "winner": winner,
        "game_over": game_over
    }

@api_router.get("/stats/{player_id}")
async def get_player_stats(player_id: str):
    """Get player statistics"""
    stats = await db.game_stats.find_one({"player_id": player_id})
    if not stats:
        # Create default stats
        default_stats = GameStats(player_id=player_id)
        await db.game_stats.insert_one(default_stats.dict())
        return default_stats.dict()
    
    # Convert ObjectId to string for JSON serialization
    if '_id' in stats:
        stats['_id'] = str(stats['_id'])
    return stats

@api_router.post("/stats/{player_id}")
async def update_player_stats(player_id: str, stats_update: dict):
    """Update player statistics"""
    update_data = stats_update.copy()
    update_data['updated_at'] = datetime.utcnow()
    
    await db.game_stats.update_one(
        {"player_id": player_id},
        {"$set": update_data},
        upsert=True
    )
    return {"success": True}

@api_router.get("/history/{player_id}")
async def get_game_history(player_id: str, limit: int = 20):
    """Get game history for a player"""
    history = await db.game_history.find({
        "$or": [
            {"player1_id": player_id},
            {"player2_id": player_id}
        ]
    }).sort("created_at", -1).limit(limit).to_list(length=limit)
    
    # Convert ObjectId to string for JSON serialization
    for game in history:
        if '_id' in game:
            game['_id'] = str(game['_id'])
    
    return history

@api_router.post("/save-game")
async def save_game(game_data: dict):
    """Save a completed game"""
    game_history = GameHistory(**game_data)
    result = await db.game_history.insert_one(game_history.dict())
    return {"success": True, "id": str(result.inserted_id)}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)