// WebSocket Manager - Handles all WebSocket communications with Deriv API
// This file provides a clean API for WebSocket operations

class WebSocketManager {
    constructor() {
        this.ws = null;
        this.appId = 1089; // Replace with your app_id
        this.isConnected = false;
        this.isAuthenticated = false;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 5;
        this.reconnectDelay = 3000;
        
        // Event callbacks
        this.callbacks = {
            onConnect: null,
            onDisconnect: null,
            onAuthenticate: null,
            onAuthError: null,
            onTick: null,
            onProposal: null,
            onBuy: null,
            onContractUpdate: null,
            onError: null
        };
    }
    
    // Register callback functions
    on(event, callback) {
        if (this.callbacks.hasOwnProperty('on' + event.charAt(0).toUpperCase() + event.slice(1))) {
            this.callbacks['on' + event.charAt(0).toUpperCase() + event.slice(1)] = callback;
        }
    }
    
    // Connect to WebSocket
    connect() {
        return new Promise((resolve, reject) => {
            try {
                this.ws = new WebSocket(`wss://ws.derivws.com/websockets/v3?app_id=${this.appId}`);
                
                this.ws.onopen = () => {
                    console.log("WebSocket connected");
                    this.isConnected = true;
                    this.reconnectAttempts = 0;
                    
                    if (this.callbacks.onConnect) {
                        this.callbacks.onConnect();
                    }
                    
                    resolve(this.ws);
                };
                
                this.ws.onmessage = (msg) => {
                    const data = JSON.parse(msg.data);
                    this.handleMessage(data);
                };
                
                this.ws.onerror = (error) => {
                    console.error("WebSocket error:", error);
                    
                    if (this.callbacks.onError) {
                        this.callbacks.onError(error);
                    }
                    
                    reject(error);
                };
                
                this.ws.onclose = () => {
                    console.log("WebSocket closed");
                    this.isConnected = false;
                    this.isAuthenticated = false;
                    
                    if (this.callbacks.onDisconnect) {
                        this.callbacks.onDisconnect();
                    }
                };
                
            } catch (error) {
                console.error("Failed to create WebSocket:", error);
                reject(error);
            }
        });
    }
    
    // Disconnect WebSocket
    disconnect() {
        if (this.ws && this.isConnected) {
            this.ws.close();
            this.ws = null;
            this.isConnected = false;
            this.isAuthenticated = false;
        }
    }
    
    // Reconnect WebSocket
    reconnect() {
        if (this.reconnectAttempts >= this.maxReconnectAttempts) {
            console.error("Max reconnection attempts reached");
            return Promise.reject("Max reconnection attempts reached");
        }
        
        this.reconnectAttempts++;
        console.log(`Reconnecting... Attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts}`);
        
        return new Promise((resolve, reject) => {
            setTimeout(() => {
                this.connect()
                    .then(resolve)
                    .catch(reject);
            }, this.reconnectDelay);
        });
    }
    
    // Send message to WebSocket
    send(data) {
        if (!this.ws || !this.isConnected) {
            console.error("WebSocket is not connected");
            return false;
        }
        
        try {
            this.ws.send(JSON.stringify(data));
            console.log("Sent:", data);
            return true;
        } catch (error) {
            console.error("Failed to send message:", error);
            return false;
        }
    }
    
    // Handle incoming messages
    handleMessage(data) {
        console.log("Received:", data.msg_type, data);
        
        switch (data.msg_type) {
            case 'authorize':
                this.handleAuthorize(data);
                break;
                
            case 'tick':
                this.handleTick(data);
                break;
                
            case 'proposal':
                this.handleProposal(data);
                break;
                
            case 'buy':
                this.handleBuy(data);
                break;
                
            case 'proposal_open_contract':
                this.handleContractUpdate(data);
                break;
                
            case 'balance':
                this.handleBalance(data);
                break;
                
            default:
                console.log("Unhandled message type:", data.msg_type);
        }
    }
    
    // Handle authorize response
    handleAuthorize(data) {
        if (data.error) {
            console.error("Authorization error:", data.error);
            this.isAuthenticated = false;
            
            if (this.callbacks.onAuthError) {
                this.callbacks.onAuthError(data.error);
            }
        } else {
            console.log("Authorization successful");
            this.isAuthenticated = true;
            
            if (this.callbacks.onAuthenticate) {
                this.callbacks.onAuthenticate(data.authorize);
            }
        }
    }
    
    // Handle tick data
    handleTick(data) {
        if (this.callbacks.onTick) {
            this.callbacks.onTick(data.tick);
        }
    }
    
    // Handle proposal response
    handleProposal(data) {
        if (this.callbacks.onProposal) {
            this.callbacks.onProposal(data);
        }
    }
    
    // Handle buy response
    handleBuy(data) {
        if (this.callbacks.onBuy) {
            this.callbacks.onBuy(data);
        }
    }
    
    // Handle contract update
    handleContractUpdate(data) {
        if (this.callbacks.onContractUpdate) {
            this.callbacks.onContractUpdate(data);
        }
    }
    
    // Handle balance update
    handleBalance(data) {
        console.log("Balance update:", data.balance);
    }
    
    // ============ API Methods ============
    
    // Authenticate with API token
    authenticate(apiToken) {
        return this.send({
            authorize: apiToken
        });
    }
    
    // Subscribe to ticks
    subscribeTicks(symbol) {
        return this.send({
            ticks: symbol,
            subscribe: 1
        });
    }
    
    // Unsubscribe from ticks
    unsubscribeTicks(subscriptionId) {
        return this.send({
            forget: subscriptionId
        });
    }
    
    // Get proposal for a trade
    getProposal(params) {
        const {
            contractType,
            symbol,
            duration,
            durationType = 't',
            stake,
            currency = 'USD',
            barrier = null
        } = params;
        
        const proposalRequest = {
            proposal: 1,
            amount: stake,
            basis: 'stake',
            contract_type: contractType,
            currency: currency,
            duration: duration,
            duration_unit: durationType,
            symbol: symbol
        };
        
        if (barrier !== null) {
            proposalRequest.barrier = barrier;
        }
        
        return this.send(proposalRequest);
    }
    
    // Buy a contract
    buyContract(proposalId, price) {
        return this.send({
            buy: proposalId,
            price: price
        });
    }
    
    // Get contract details
    getContractDetails(contractId) {
        return this.send({
            proposal_open_contract: 1,
            contract_id: contractId,
            subscribe: 1
        });
    }
    
    // Sell a contract
    sellContract(contractId, price) {
        return this.send({
            sell: contractId,
            price: price
        });
    }
    
    // Get account balance
    getBalance() {
        return this.send({
            balance: 1,
            subscribe: 1
        });
    }
    
    // Get profit table
    getProfitTable(params = {}) {
        return this.send({
            profit_table: 1,
            description: 1,
            limit: params.limit || 50,
            offset: params.offset || 0,
            sort: params.sort || 'DESC'
        });
    }
    
    // Get transaction history
    getTransactions(params = {}) {
        return this.send({
            statement: 1,
            description: 1,
            limit: params.limit || 50,
            offset: params.offset || 0
        });
    }
    
    // Ping server
    ping() {
        return this.send({
            ping: 1
        });
    }
    
    // Get server time
    getServerTime() {
        return this.send({
            time: 1
        });
    }
    
    // Get active symbols
    getActiveSymbols(params = {}) {
        return this.send({
            active_symbols: params.productType || 'basic',
            landing_company: params.landingCompany || 'svg'
        });
    }
    
    // Get trading times
    getTradingTimes(date) {
        return this.send({
            trading_times: date || new Date().toISOString().split('T')[0]
        });
    }
    
    // Get asset index
    getAssetIndex() {
        return this.send({
            asset_index: 1
        });
    }
    
    // Check connection status
    isWebSocketConnected() {
        return this.isConnected && this.ws && this.ws.readyState === WebSocket.OPEN;
    }
    
    // Check authentication status
    isWebSocketAuthenticated() {
        return this.isAuthenticated;
    }
    
    // Get WebSocket instance
    getWebSocket() {
        return this.ws;
    }
}

// Create singleton instance
const wsManager = new WebSocketManager();

// Export for use in other files
window.wsManager = wsManager;

console.log("WebSocket Manager loaded successfully");
