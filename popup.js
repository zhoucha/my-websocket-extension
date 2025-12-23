


document.addEventListener('DOMContentLoaded', function () {
  const wsUrlInput = document.getElementById('ws-url');
  const connectBtn = document.getElementById('connect-btn');
  const disconnectBtn = document.getElementById('disconnect-btn');
  const sendBtn = document.getElementById('send-btn');
  const messageInput = document.getElementById('message-input');
  const messageLog = document.getElementById('message-log');
  const statusDisplay = document.getElementById('status-display');

  let connectionStatus = 'disconnected';

  // 更新状态显示
  function updateStatus(status, message = '') {
    connectionStatus = status;
    statusDisplay.className = 'status ' + status;
    
    switch(status) {
      case 'connected':
        statusDisplay.textContent = '已连接' + (message ? ': ' + message : '');
        connectBtn.disabled = true;
        disconnectBtn.disabled = false;
        sendBtn.disabled = false;
        break;
      case 'disconnected':
        statusDisplay.textContent = '未连接' + (message ? ': ' + message : '');
        connectBtn.disabled = false;
        disconnectBtn.disabled = true;
        sendBtn.disabled = true;
        break;
      case 'connecting':
        statusDisplay.textContent = '连接中...';
        connectBtn.disabled = true;
        disconnectBtn.disabled = true;
        sendBtn.disabled = true;
        break;
    }
  }

  // 添加消息到日志
  function addMessageToLog(message, type = 'received') {
    const messageItem = document.createElement('div');
    messageItem.className = 'message-item';
    
    const timestamp = new Date().toLocaleTimeString();
    const prefix = type === 'sent' ? '[发送]' : '[接收]';
    
    messageItem.innerHTML = `
      <span style="color:#666">${timestamp} ${prefix}</span><br>
      ${escapeHtml(message)}
    `;
    
    messageLog.prepend(messageItem);
    
    // 限制日志数量
    if (messageLog.children.length > 50) {
      messageLog.removeChild(messageLog.lastChild);
    }
  }

  // HTML转义
  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  // 连接按钮点击事件
  connectBtn.addEventListener('click', async () => {
    const url = wsUrlInput.value.trim();
    
    if (!url) {
      alert('请输入WebSocket URL');
      return;
    }

    if (!url.startsWith('ws://') && !url.startsWith('wss://')) {
      alert('URL必须以 ws:// 或 wss:// 开头');
      return;
    }

    updateStatus('connecting');
    
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'CONNECT_WS',
        url: url
      });
      
      if (!response.success) {
        updateStatus('disconnected', response.message);
      }
    } catch (error) {
      updateStatus('disconnected', error.message);
    }
  });

  // 断开连接按钮点击事件
  disconnectBtn.addEventListener('click', async () => {
    await chrome.runtime.sendMessage({ type: 'DISCONNECT_WS' });
    updateStatus('disconnected', '用户主动断开');
  });

  // 发送按钮点击事件
  sendBtn.addEventListener('click', async () => {
    const message = messageInput.value.trim();
    
    if (!message) {
      alert('请输入要发送的消息');
      return;
    }

    try {
      const response = await chrome.runtime.sendMessage({
        type: 'SEND_MESSAGE',
        data: message
      });
      
      if (response.success) {
        addMessageToLog(message, 'sent');
        messageInput.value = '';
      } else {
        alert('发送失败，请检查连接状态');
      }
    } catch (error) {
      alert('发送失败: ' + error.message);
    }
  });

  // 监听来自background的消息
  chrome.runtime.onMessage.addListener((request) => {
    switch (request.type) {
      case 'WS_STATUS':
        updateStatus(request.status, request.url || request.reason);
        break;
        
      case 'WS_MESSAGE':
        addMessageToLog(request.data);
        break;
        
      case 'WS_ERROR':
        updateStatus('disconnected', request.error);
        break;
    }
  });

  // 初始加载时获取连接状态
  chrome.runtime.sendMessage({ type: 'GET_STATUS' }, (response) => {
    if (response) {
      updateStatus(response.status);
    }
  });

  // 按Enter键发送消息
  messageInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendBtn.click();
    }
  });
});