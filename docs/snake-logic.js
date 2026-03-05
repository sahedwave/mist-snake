export const DIRECTIONS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const OPPOSITE = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};

export function createInitialState(config = {}) {
  const rows = config.rows ?? 20;
  const cols = config.cols ?? 20;
  const centerX = Math.floor(cols / 2);
  const centerY = Math.floor(rows / 2);
  const snake = [
    { x: centerX, y: centerY },
    { x: centerX - 1, y: centerY },
    { x: centerX - 2, y: centerY },
  ];

  return {
    rows,
    cols,
    snake,
    direction: "right",
    pendingDirection: "right",
    food: placeFood(rows, cols, snake, Math.random),
    foodNumber: config.foodNumberStart ?? 9,
    score: 0,
    gameOver: false,
    paused: false,
    won: false,
  };
}

export function getResolvedDirection(state) {
  return OPPOSITE[state.direction] === state.pendingDirection
    ? state.direction
    : state.pendingDirection;
}

export function queueDirection(state, requestedDirection) {
  if (!DIRECTIONS[requestedDirection]) {
    return state;
  }
  if (OPPOSITE[state.direction] === requestedDirection) {
    return state;
  }

  return {
    ...state,
    pendingDirection: requestedDirection,
  };
}

export function togglePause(state) {
  if (state.gameOver) {
    return state;
  }

  return {
    ...state,
    paused: !state.paused,
  };
}

export function getTickMs(score) {
  return Math.max(70, 130 - Math.floor(score / 3) * 8);
}

export function advanceState(state, rng = Math.random, options = {}) {
  if (state.gameOver || state.paused) {
    return state;
  }

  const direction = getResolvedDirection(state);
  const move = DIRECTIONS[direction];
  const currentHead = state.snake[0];
  let nextHead = { x: currentHead.x + move.x, y: currentHead.y + move.y };

  if (options.wrap) {
    nextHead = normalizeHead(nextHead, state.rows, state.cols);
  } else if (!isInsideBoard(nextHead, state.rows, state.cols)) {
    return {
      ...state,
      direction,
      gameOver: true,
    };
  }

  if (options.blockedCells && options.blockedCells.has(posKey(nextHead))) {
    return {
      ...state,
      direction,
      gameOver: true,
    };
  }

  const ateFood = samePos(nextHead, state.food);
  const bodyToCheck = ateFood ? state.snake : state.snake.slice(0, -1);

  const hasSelfCollision = bodyToCheck.some((segment) => samePos(segment, nextHead));
  if (hasSelfCollision && !options.ignoreSelfCollision) {
    return {
      ...state,
      direction,
      gameOver: true,
    };
  }

  const nextSnake = [nextHead, ...state.snake];
  if (!ateFood) {
    nextSnake.pop();
  }

  let won = false;
  let nextFood = state.food;
  let nextScore = state.score;
  let nextFoodNumber = state.foodNumber;

  if (ateFood) {
    nextScore += 1;
    const maxCells = state.rows * state.cols;
    if (nextSnake.length === maxCells && !options.noWin) {
      won = true;
      nextFood = null;
    } else {
      nextFood = placeFood(state.rows, state.cols, nextSnake, rng);
      nextFoodNumber += 1;
    }
  }

  return {
    ...state,
    snake: nextSnake,
    direction,
    pendingDirection: direction,
    food: nextFood,
    foodNumber: nextFoodNumber,
    score: nextScore,
    won,
    gameOver: won,
  };
}

export function placeFood(rows, cols, snake, rng = Math.random, blocked = new Set()) {
  const occupied = new Set(snake.map((s) => posKey(s)));
  const empty = [];

  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const key = `${x},${y}`;
      if (!occupied.has(key) && !blocked.has(key)) {
        empty.push({ x, y });
      }
    }
  }

  if (empty.length === 0) {
    return null;
  }

  return empty[Math.floor(rng() * empty.length)];
}

export function normalizeHead(point, rows, cols) {
  return {
    x: (point.x + cols) % cols,
    y: (point.y + rows) % rows,
  };
}

export function posKey(point) {
  return `${point.x},${point.y}`;
}

function isInsideBoard(point, rows, cols) {
  return point.x >= 0 && point.x < cols && point.y >= 0 && point.y < rows;
}

function samePos(a, b) {
  return Boolean(a && b && a.x === b.x && a.y === b.y);
}
