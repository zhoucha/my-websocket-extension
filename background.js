// WebSocket连接管理
let ws = null;
let reconnectInterval = null;
let reconnectAttempts = 0;
const maxReconnectAttempts = 5;
//手动关闭状态码
let manualClose = 1000;
//连接关闭状态码
let closeCode = 0;



class WebSocketManager {
    constructor() {
        this.status = 'disconnected';
        this.messageHandlers = new Set();
    }

    // 连接WebSocket
    async connect(url, options = {}) {
        if (this.status === 'connecting' || this.status === 'connected') {
            return { success: false, message: '已有连接存在' };
        }

        try {
            this.status = 'connecting';

            // 发送连接状态给popup
            // chrome.runtime.sendMessage({
            //     type: 'WS_STATUS',
            //     status: 'connecting'
            // });
            sendMessageToPopup({
                type: 'WS_STATUS',
                status: 'connecting'
            });

            

            ws = new WebSocket(url);

            ws.onopen = () => {
                this.status = 'connected';
                reconnectAttempts = 0;
                clearReconnectTimer();

                console.log('WebSocket连接成功:', url);
                chrome.runtime.sendMessage({
                    type: 'WS_STATUS',
                    status: 'connected',
                    url: url
                });
                
                // 开始发送心跳
                startHeartbeatTimer();

            };

            ws.onmessage = (event) => {
                console.log('收到消息:', event.data);

                // 发送给所有监听者
                // chrome.runtime.sendMessage({
                //     type: 'WS_MESSAGE',
                //     data: event.data,
                //     timestamp: new Date().toISOString()
                // });

                sendMessageToPopup({
                    type: 'WS_MESSAGE',
                    data: event.data,
                    timestamp: new Date().toISOString()
                });

                // 可选：发送通知
                this.sendNotification('收到WebSocket消息', event.data);
            };

            ws.onerror = (error) => {
                console.error('WebSocket错误:', error);
                // chrome.runtime.sendMessage({
                //     type: 'WS_ERROR',
                //     error: '连接错误'
                // });

                sendMessageToPopup({
                    type: 'WS_ERROR',
                    error: '连接错误'
                });
                
            };

            ws.onclose = (event) => {
                this.status = 'disconnected';
                console.log('连接关闭:', event.code, event.reason);
                closeCode = event.code;
                // chrome.runtime.sendMessage({
                //     type: 'WS_STATUS',
                //     status: 'disconnected',
                //     code: event.code,
                //     reason: event.reason
                // });
                 sendMessageToPopup({
                    type: 'WS_STATUS',
                    status: 'disconnected',
                    code: event.code,
                    reason: event.reason
                });

                stopHeartbeatTimer();

                // 自动重连逻辑
                if (reconnectAttempts < maxReconnectAttempts) {
                    scheduleReconnect(url, options);
                }
            };

            return { success: true, message: '正在连接...' };

        } catch (error) {
            this.status = 'disconnected';
            console.error('连接失败:', error);
            return { success: false, message: error.message };
        }
    }

    // 发送消息
    send(data) {
        if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(data);
            return true;
        }
        return false;
    }

    // 断开连接
    disconnect() {
        if (ws) {
            ws.close(manualClose, '用户主动断开');
            ws = null;
        }
        clearReconnectTimer();
        this.status = 'disconnected';
        reconnectAttempts = 0;

        // 获取当前标签页
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            console.log('tabs==', tabs);
            const tab = tabs[0];
            
            chrome.scripting.executeScript({
                target: { tabId: tabs[0].id },
                func: () => {
                // 仅注入特定函数逻辑
                console.log('注入的受保护函数');
                }
            });
       
            //这种方式只能是本地脚本注入，不能是远程脚本
            // chrome.scripting.executeScript({
            // target: { tabId: tab.id },
            // files: ['https://cdn.jsdelivr.net/npm/jquery@3.7.1/dist/jquery.min.js']
            // }, () => {
            // console.log('脚本注入完成');
            // });
        });


        



    }

    // 获取连接状态
    getStatus() {
        return this.status;
    }

    // 发送通知
    async sendNotification(title, message) {
        await chrome.notifications.create({
            type: 'basic',
            iconUrl:  chrome.runtime.getURL('icons/icon48.png'),
            title: title,
            message: typeof message === 'string' ? message : JSON.stringify(message)
        });
    }
}


// 创建WebSocket管理器实例
const wsManager = new WebSocketManager();

// 重连定时器
function scheduleReconnect(url, options) {

    if(closeCode===manualClose){
        console.log('连接正常关闭，不进行重连');
        return;
    }
    reconnectAttempts++;
    const delay = Math.min(1000 * Math.pow(2, reconnectAttempts), 30000);
    console.log(`等待 ${delay}ms 后重试连接... (尝试: ${reconnectAttempts})`);
    reconnectInterval = setTimeout(() => {
        wsManager.connect(url, options);
    }, delay);
}

function clearReconnectTimer() {
    if (reconnectInterval) {
        clearTimeout(reconnectInterval);
        reconnectInterval = null;
    }
}

//启动心跳计时器
let sendHeartbeatTimer = null;
function startHeartbeatTimer() { 
    stopHeartbeatTimer();
     sendHeartbeatTimer =   setInterval(() => {
         wsManager.send(JSON.stringify({ type: 'heartbeat', timestamp: Date.now() }));
     }, 5000);
    
}

function stopHeartbeatTimer() { 
     sendHeartbeatTimer && clearInterval(sendHeartbeatTimer);
     sendHeartbeatTimer = null;
}
   

// 替换所有 chrome.runtime.sendMessage 调用
function sendMessageToPopup(message) {
  chrome.runtime.sendMessage(message).catch((error) => {
    // popup没有打开是正常情况，不需要记录为错误
    if (error.message.includes('Receiving end does not exist')) {
      console.log('Popup未打开，消息被忽略:', message.type);
    } else {
      console.error('发送消息失败:', error);
    }
  });
}

    

// 监听来自popup的消息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    switch (request.type) {
        case 'CONNECT_WS':
            wsManager.connect(request.url).then(sendResponse);
            return true;

        case 'DISCONNECT_WS':
            wsManager.disconnect();
            sendResponse({ success: true });
            break;

        case 'SEND_MESSAGE':
            const success = wsManager.send(request.data);
            sendResponse({ success });
            break;

        case 'GET_STATUS':
            sendResponse({
                status: wsManager.getStatus(),
                reconnectAttempts
            });
            break;
    }
});


//只有在未配置 popup时，才监听浏览器图标点击事件
chrome.action.onClicked.addListener((tab) => {
  console.log('注入脚本到当前页面:', tab.id);
  chrome.scripting.executeScript({
    target: { tabId: tab.id },
    files: ['inject.js']
  });
    
});


