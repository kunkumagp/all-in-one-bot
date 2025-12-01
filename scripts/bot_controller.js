// Bot Controller - Handles all bot-specific logic and operations
// This file manages trading operations and bot lifecycle

let isRunning = false;
let tradesOn = false;
let onTradeCount = 0;
let market = null;
let apiToken = null;

// Initialize bot when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    initializeBot();
});

function initializeBot() {
    console.log("Initializing bot...");
    
    // Set up event listeners
    setupEventListeners();
    
    // Set up WebSocket callbacks
    setupWebSocketCallbacks();
    
    // Initialize button state
    updateStartStopButton();
}

function setupWebSocketCallbacks() {
    // Called when WebSocket connects
    wsManager.on('connect', () => {
        console.log("WebSocket connected - Bot ready");
        setFlashNotification("Connected to server. Authenticating...", 2);
    });
    
    // Called when WebSocket disconnects
    wsManager.on('disconnect', () => {
        console.log("WebSocket disconnected");
        if (botRunningStatus) {
            setFlashNotification("Connection lost. Reconnecting...", 3);
            setTimeout(() => {
                if (botRunningStatus) {
                    wsManager.reconnect();
                }
            }, 3000);
        }
    });
    
    // Called when authentication succeeds
    wsManager.on('authenticate', (authorizeData) => {
        console.log("Authentication successful");
        setFlashNotification("Authenticated successfully!", 2);
        
        // Set account details
        setAccountDetailsAndAcount(authorizeData);
        
        // Subscribe to ticks for the selected market
        wsManager.subscribeTicks(market);
    });
    
    // Called when authentication fails
    wsManager.on('authError', (error) => {
        console.error("Authentication failed:", error);
        setFlashNotification("Authorization failed: " + error.message, 5);
        stopBot();
    });
    
    // Called when tick data is received
    wsManager.on('tick', (tick) => {
        handleTickData(tick);
    });
    
    // Called when proposal response is received
    wsManager.on('proposal', (proposalData) => {
        handleProposalResponse(proposalData);
    });
    
    // Called when buy response is received
    wsManager.on('buy', (buyData) => {
        handleBuyResponse(buyData);
    });
    
    // Called when contract update is received
    wsManager.on('contractUpdate', (contractData) => {
        handleContractUpdate(contractData);
    });
    
    // Called when WebSocket error occurs
    wsManager.on('error', (error) => {
        console.error("WebSocket error:", error);
        setFlashNotification("Connection error. Please try again.", 5);
    });
}

function setupEventListeners() {
    // Start/Stop button click handler
    if (startStopBtn) {
        startStopBtn.addEventListener('click', handleStartStopClick);
    }
    
    // Account selection change handler
    if (accountSelectElement) {
        accountSelectElement.addEventListener('change', handleAccountChange);
    }
    
    // Market selection change handler
    if (marketSelectElement) {
        marketSelectElement.addEventListener('change', handleMarketChange);
    }
}

function handleStartStopClick() {
    if (botRunningStatus === false) {
        startBot();
    } else {
        stopBot();
    }
}

function handleAccountChange(event) {
    const selectedAccount = event.target.value;
    console.log("Account changed to:", selectedAccount);
    apiToken = selectedAccount;
}

function handleMarketChange(event) {
    const selectedMarket = event.target.value;
    console.log("Market changed to:", selectedMarket);
    market = selectedMarket;
    
    // Update market interval
    const marketObj = marketArray.find(item => item.value === selectedMarket);
    if (marketObj) {
        marketInterval = marketObj.interval;
    }
}

function startBot() {
    console.log("Starting bot...");
    
    // Validate inputs
    if (!apiToken) {
        apiToken = accountSelectElement.value;
        if (!apiToken) {
            alert("Please select an account first!");
            return;
        }
    }
    
    if (!market) {
        market = marketSelectElement.value;
        if (!market) {
            alert("Please select a market first!");
            return;
        }
    }
    
    // Update bot status
    botRunningStatus = true;
    isRunning = true;
    updateStartStopButton();
    
    // Start WebSocket connection
    setFlashNotification("Bot is starting...", 3);
    
    wsManager.connect()
        .then(() => {
            // Authenticate after connection
            wsManager.authenticate(apiToken);
        })
        .catch((error) => {
            console.error("Failed to connect:", error);
            setFlashNotification("Failed to connect. Please try again.", 5);
            stopBot();
        });
}

function stopBot() {
    console.log("Stopping bot...");
    
    // Update bot status
    botRunningStatus = false;
    isRunning = false;
    tradesOn = false;
    updateStartStopButton();
    
    // Disconnect WebSocket
    wsManager.disconnect();
    
    setFlashNotification("Bot stopped.", 3);
}

function handleContractClose(contract) {
    console.log("Contract closed:", contract);
    
    const profit = contract.profit;
    const buyPrice = contract.buy_price;
    
    // Update account info and stats
    setInfo(contract, profit);
    
    // Update stake based on result
    if (profit > 0) {
        console.log("Trade WON! Profit:", profit);
        stakeChange("Win");
        lostCountInRow = 0;
    } else {
        console.log("Trade LOST! Loss:", profit);
        stakeChange("Loss");
        lostCountInRow += 1;
    }
    
    // Store current loss amount in localStorage
    localStorage.setItem('currentLossAmount', currentLossAmount);
    
    // Trade is now closed
    isTradeOpen = false;
    
    // Check if we should continue trading
    if (botRunningStatus) {
        // Check target conditions
        if (checkTargetConditions()) {
            // Wait before next trade
            const waitTime = marketInterval || 2000;
            setTimer(waitTime);
            
            setTimeout(() => {
                if (botRunningStatus && !isTradeOpen) {
                    // Place next trade
                    runPrediction();
                }
            }, waitTime);
        } else {
            console.log("Target reached or limit hit. Stopping bot.");
            stopBot();
        }
    }
}

function checkTargetConditions() {
    // Check if target profit reached
    if (currentProfitAmount >= targetAmount) {
        setFlashNotification("Target profit reached! Bot stopping.", 5);
        reserParams();
        return true; // Continue (will reset and continue)
    }
    
    // Check if day target reached
    const dayTargetCapital = Number(localStorage.getItem('datTargetCapital')) || 0;
    if (dayTargetCapital > 0 && updatedAccountBalance >= dayTargetCapital) {
        setFlashNotification("Day target reached! Bot stopping.", 5);
        return false; // Stop
    }
    
    // Check if balance is too low
    if (updatedAccountBalance < (initialAccountBalance * 0.5)) {
        setFlashNotification("Balance too low. Bot stopping.", 5);
        return false; // Stop
    }
    
    return true; // Continue trading
}

// Auto-trade function (can be triggered manually or automatically)
function startAutoTrading() {
    if (!botRunningStatus || isTradeOpen) {
        return;
    }
    
    console.log("Starting auto-trading...");
    runPrediction();
}

// Manual trade trigger
function triggerManualTrade(prediction = null, duration = null, tradeType = null) {
    if (!botRunningStatus) {
        alert("Please start the bot first!");
        return;
    }
    
    if (isTradeOpen) {
        alert("A trade is already open!");
        return;
    }
    
    placeTrade(prediction, duration, tradeType);
}

// Export functions for external use
window.botController = {
    startBot,
    stopBot,
    startAutoTrading,
    triggerManualTrade,
    isRunning: () => botRunningStatus
};

console.log("Bot Controller loaded successfully");
