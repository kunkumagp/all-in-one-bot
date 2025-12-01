# Bot Architecture Documentation

## File Structure

```
all-in-one-bot/
├── index.html                          # Main HTML file
├── css/
│   └── main.css                        # Styles
└── scripts/
    ├── common_function.js              # Common utility functions
    ├── websocket_manager.js            # WebSocket communication layer (NEW)
    └── bot_controller.js               # Bot logic and operations (NEW)
```

## Architecture Overview

The bot is now structured in three layers:

### 1. **Common Functions Layer** (`common_function.js`)
- Contains all reusable utility functions
- UI update functions (`setAccountInfo`, `setFlashNotification`, etc.)
- Data processing functions (`getLastDigits`, `calculateMartingale`, etc.)
- Prediction algorithms (`EvenOddPredictor` class)
- Display formatters and helpers
- **Does NOT handle WebSocket directly anymore**

### 2. **WebSocket Manager Layer** (`websocket_manager.js`)
- **Handles ALL WebSocket communications**
- Provides a clean API for trading operations
- Manages connection lifecycle (connect, disconnect, reconnect)
- Event-driven architecture with callbacks
- Reusable and testable

### 3. **Bot Controller Layer** (`bot_controller.js`)
- **Handles bot-specific logic and decision making**
- Manages bot lifecycle (start, stop)
- Coordinates between WebSocket and UI
- Implements trading strategies
- Handles event listeners for UI elements

---

## WebSocket Manager API

### Connection Methods

```javascript
// Connect to WebSocket
wsManager.connect()
  .then(() => console.log("Connected"))
  .catch(error => console.error(error));

// Disconnect
wsManager.disconnect();

// Reconnect
wsManager.reconnect();
```

### Event Callbacks

```javascript
// Register callbacks
wsManager.on('connect', () => { /* handle connection */ });
wsManager.on('disconnect', () => { /* handle disconnection */ });
wsManager.on('authenticate', (data) => { /* handle auth success */ });
wsManager.on('authError', (error) => { /* handle auth error */ });
wsManager.on('tick', (tick) => { /* handle tick data */ });
wsManager.on('proposal', (data) => { /* handle proposal */ });
wsManager.on('buy', (data) => { /* handle buy response */ });
wsManager.on('contractUpdate', (data) => { /* handle contract updates */ });
wsManager.on('error', (error) => { /* handle errors */ });
```

### Trading Methods

```javascript
// Authenticate
wsManager.authenticate(apiToken);

// Subscribe to ticks
wsManager.subscribeTicks('R_10');

// Get proposal
wsManager.getProposal({
    contractType: 'DIGITEVEN',
    symbol: 'R_10',
    duration: 5,
    durationType: 't',
    stake: 1.00,
    currency: 'USD'
});

// Buy contract
wsManager.buyContract(proposalId, price);

// Get contract details
wsManager.getContractDetails(contractId);

// Sell contract
wsManager.sellContract(contractId, price);

// Get balance
wsManager.getBalance();
```

### Utility Methods

```javascript
// Check connection status
wsManager.isWebSocketConnected();

// Check authentication status
wsManager.isWebSocketAuthenticated();

// Get WebSocket instance
wsManager.getWebSocket();

// Ping server
wsManager.ping();

// Get server time
wsManager.getServerTime();
```

---

## Bot Controller Flow

### 1. Initialization
```
DOM Ready → initializeBot() → setupEventListeners() → setupWebSocketCallbacks()
```

### 2. Start Bot Flow
```
User clicks "Start Bot"
    ↓
handleStartStopClick()
    ↓
Validate inputs (account, market)
    ↓
Update botRunningStatus = true
    ↓
updateStartStopButton() → Button turns RED, shows "Stop Bot"
    ↓
wsManager.connect()
    ↓
wsManager.authenticate(apiToken)
    ↓
onAuthenticate callback
    ↓
setAccountDetailsAndAcount()
    ↓
wsManager.subscribeTicks(market)
    ↓
Bot is running, waiting for ticks
```

### 3. Trading Flow
```
Tick received
    ↓
handleTickData()
    ↓
Decision logic (when to trade)
    ↓
runPrediction() or placeTrade()
    ↓
wsManager.getProposal()
    ↓
handleProposalResponse()
    ↓
wsManager.buyContract()
    ↓
handleBuyResponse()
    ↓
wsManager.getContractDetails() (subscribe to updates)
    ↓
handleContractUpdate() (monitor progress)
    ↓
Contract closes
    ↓
handleContractClose()
    ↓
Update stats, check targets
    ↓
Wait → Place next trade OR Stop bot
```

### 4. Stop Bot Flow
```
User clicks "Stop Bot"
    ↓
handleStartStopClick()
    ↓
Update botRunningStatus = false
    ↓
updateStartStopButton() → Button turns GREEN, shows "Start Bot"
    ↓
wsManager.disconnect()
    ↓
Bot stopped
```

---

## Key Benefits of This Architecture

### ✅ Separation of Concerns
- **WebSocket logic** is isolated in `websocket_manager.js`
- **Bot logic** is isolated in `bot_controller.js`
- **Common utilities** remain in `common_function.js`

### ✅ Reusability
- WebSocket manager can be reused in other projects
- Easy to test individual components
- Functions are modular and independent

### ✅ Maintainability
- Easy to find and fix bugs (each file has clear responsibility)
- Changes to WebSocket don't affect bot logic
- Changes to bot logic don't affect WebSocket

### ✅ Flexibility
- Can easily swap WebSocket provider
- Can add new trading strategies without touching WebSocket code
- Can implement different bot behaviors using the same WebSocket manager

### ✅ Event-Driven Architecture
- Clean callback system
- No tight coupling between components
- Easy to extend with new events

---

## Usage Examples

### Example 1: Manual Trade
```javascript
// From browser console
window.botController.triggerManualTrade('even', 5, null);
```

### Example 2: Start Auto-Trading
```javascript
// From browser console
window.botController.startAutoTrading();
```

### Example 3: Check Bot Status
```javascript
// From browser console
window.botController.isRunning(); // returns true or false
```

### Example 4: Direct WebSocket Call
```javascript
// Get balance
wsManager.getBalance();

// Get profit table
wsManager.getProfitTable({ limit: 100 });

// Ping server
wsManager.ping();
```

---

## Configuration

### Update App ID
Edit `websocket_manager.js`:
```javascript
constructor() {
    this.appId = 1089; // Change this to your app_id
    // ...
}
```

### Update Reconnection Settings
Edit `websocket_manager.js`:
```javascript
constructor() {
    this.maxReconnectAttempts = 5;  // Max reconnection attempts
    this.reconnectDelay = 3000;      // Delay between attempts (ms)
    // ...
}
```

---

## Debugging

### Enable Detailed Logging
All WebSocket messages are logged to console:
```
Sent: {proposal: 1, amount: "1.00", ...}
Received: tick {msg_type: "tick", tick: {...}}
```

### Check WebSocket Status
```javascript
// In browser console
wsManager.isWebSocketConnected();
wsManager.isWebSocketAuthenticated();
```

### Monitor Bot Status
```javascript
// In browser console
botRunningStatus  // true/false
isTradeOpen       // true/false
stake             // current stake amount
```

---

## Future Enhancements

1. **Add more trading strategies** in `bot_controller.js`
2. **Implement stop-loss/take-profit** logic
3. **Add historical data analysis** using WebSocket manager
4. **Create unit tests** for each module
5. **Add trade logging** to database/file
6. **Implement backtesting** using historical data

---

## Troubleshooting

### Bot won't start
- Check if account and market are selected
- Check browser console for errors
- Verify API token is valid

### WebSocket keeps disconnecting
- Check internet connection
- Verify app_id is correct
- Check Deriv API status

### Trades not executing
- Check account balance
- Verify market is active
- Check stake amount is within limits

---

## File Load Order (Important!)

The HTML file loads scripts in this order:
```html
<script src="./scripts/common_function.js"></script>     <!-- 1st: Utilities -->
<script src="./scripts/websocket_manager.js"></script>   <!-- 2nd: WebSocket -->
<script src="./scripts/bot_controller.js"></script>      <!-- 3rd: Bot Logic -->
```

This order is **critical** because:
- Bot controller depends on WebSocket manager
- Both depend on common functions
