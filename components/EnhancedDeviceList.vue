<template>
  <view class="device-list">
    <view class="list-header">
      <text class="header-title">蓝牙设备</text>
      <text class="device-count">({{ devices.length }})</text>
      <view v-if="isScanning" class="scanning-indicator">
        <text class="scanning-text">扫描中...</text>
        <view class="scanning-dot"></view>
      </view>
    </view>
    
    <!-- 绑定设备区域 -->
    <view v-if="boundDevices.length > 0" class="device-section">
      <view class="section-header">
        <text class="section-title">🔗 绑定设备</text>
        <text class="section-count">({{ boundDevices.length }})</text>
      </view>
      
      <view class="device-items">
        <view 
          v-for="device in boundDevices" 
          :key="device.deviceId"
          class="device-item bound-device"
          :class="{ 
            connected: device.deviceId === connectedDeviceId,
            connecting: device.deviceId === connectingDeviceId,
            'last-connected': device.isLastConnected
          }"
          @click="$emit('device-click', device)"
        >
          <view class="device-status-indicator">
            <view 
              class="status-dot" 
              :class="{
                connected: device.deviceId === connectedDeviceId,
                connecting: device.deviceId === connectingDeviceId,
                bound: true
              }"
            ></view>
          </view>
          
          <view class="device-info">
            <view class="device-name">
              <text class="name-text">{{ getDeviceDisplayName(device) }}</text>
              <view class="device-badges">
                <text v-if="device.isLastConnected" class="badge last-connected-badge">上次连接</text>
                <text class="badge bound-badge">已绑定</text>
                <text v-if="isCOPDDevice(device)" class="badge copd-badge">慢阻肺设备</text>
              </view>
            </view>
            <text class="device-id">{{ formatDeviceId(device.deviceId) }}</text>
            <view class="device-meta">
              <text class="device-rssi" :class="getRssiClass(device.RSSI)">
                {{ formatRssi(device.RSSI) }}
              </text>
              <text v-if="device.lastConnectedTime" class="last-time">
                {{ formatLastConnectedTime(device.lastConnectedTime) }}
              </text>
            </view>
          </view>
          
          <view class="device-actions">
            <button 
              v-if="device.deviceId !== connectedDeviceId && device.deviceId !== connectingDeviceId"
              class="action-btn connect-btn"
              @click.stop="$emit('connect', device)"
            >
              连接
            </button>
            
            <button 
              v-if="device.deviceId === connectedDeviceId"
              class="action-btn disconnect-btn"
              @click.stop="$emit('disconnect', device)"
            >
              断开
            </button>
            
            <button 
              v-if="device.deviceId === connectingDeviceId"
              class="action-btn connecting-btn"
              disabled
            >
              <view class="connecting-spinner"></view>
              连接中
            </button>
            
            <button 
              class="action-btn unbind-btn"
              @click.stop="$emit('unbind', device)"
            >
              解绑
            </button>
          </view>
        </view>
      </view>
    </view>
    
    <!-- 可用设备区域 -->
    <view v-if="availableDevices.length > 0" class="device-section">
      <view class="section-header">
        <text class="section-title">📱 可用设备</text>
        <text class="section-count">({{ availableDevices.length }})</text>
      </view>
      
      <view class="device-items">
        <view 
          v-for="device in availableDevices" 
          :key="device.deviceId"
          class="device-item available-device"
          :class="{ 
            connected: device.deviceId === connectedDeviceId,
            connecting: device.deviceId === connectingDeviceId
          }"
          @click="$emit('device-click', device)"
        >
          <view class="device-status-indicator">
            <view 
              class="status-dot" 
              :class="{
                connected: device.deviceId === connectedDeviceId,
                connecting: device.deviceId === connectingDeviceId,
                available: true
              }"
            ></view>
          </view>
          
          <view class="device-info">
            <view class="device-name">
              <text class="name-text">{{ getDeviceDisplayName(device) }}</text>
              <view class="device-badges">
                <text v-if="isCOPDDevice(device)" class="badge copd-badge">慢阻肺设备</text>
              </view>
            </view>
            <text class="device-id">{{ formatDeviceId(device.deviceId) }}</text>
            <view class="device-meta">
              <text class="device-rssi" :class="getRssiClass(device.RSSI)">
                {{ formatRssi(device.RSSI) }}
              </text>
            </view>
          </view>
          
          <view class="device-actions">
            <button 
              v-if="device.deviceId !== connectedDeviceId && device.deviceId !== connectingDeviceId"
              class="action-btn connect-btn"
              @click.stop="$emit('connect', device)"
            >
              连接
            </button>
            
            <button 
              v-if="device.deviceId === connectedDeviceId"
              class="action-btn disconnect-btn"
              @click.stop="$emit('disconnect', device)"
            >
              断开
            </button>
            
            <button 
              v-if="device.deviceId === connectingDeviceId"
              class="action-btn connecting-btn"
              disabled
            >
              <view class="connecting-spinner"></view>
              连接中
            </button>
            
            <button 
              class="action-btn bind-btn"
              @click.stop="$emit('bind', device)"
            >
              绑定
            </button>
          </view>
        </view>
      </view>
    </view>
    
    <!-- 空状态 -->
    <view v-if="devices.length === 0 && !isScanning" class="empty-state">
      <text class="empty-icon">📱</text>
      <text class="empty-text">暂无发现设备</text>
      <text class="empty-hint">请点击扫描按钮搜索设备</text>
    </view>
  </view>
</template>

<script>
export default {
  name: 'EnhancedDeviceList',
  props: {
    devices: {
      type: Array,
      default: () => []
    },
    connectedDeviceId: {
      type: String,
      default: ''
    },
    connectingDeviceId: {
      type: String,
      default: ''
    },
    isScanning: {
      type: Boolean,
      default: false
    }
  },
  
  computed: {
    // 已绑定设备
    boundDevices() {
      return this.devices.filter(device => device.isBound)
    },
    
    // 可用设备（未绑定）
    availableDevices() {
      return this.devices.filter(device => !device.isBound)
    }
  },
  
  methods: {
    // 格式化设备ID
    formatDeviceId(deviceId) {
      if (!deviceId) return 'N/A'
      
      // 如果设备ID太长，只显示前8位和后4位
      if (deviceId.length > 16) {
        return `${deviceId.substring(0, 8)}...${deviceId.substring(deviceId.length - 4)}`
      }
      
      return deviceId
    },
    
    // 格式化信号强度
    formatRssi(rssi) {
      if (!rssi || rssi === 0) return '信号未知'
      
      return `${rssi}dBm`
    },
    
    // 获取信号强度样式类
    getRssiClass(rssi) {
      if (!rssi || rssi === 0) return 'rssi-unknown'
      
      if (rssi >= -50) return 'rssi-excellent'
      if (rssi >= -60) return 'rssi-good'
      if (rssi >= -70) return 'rssi-fair'
      return 'rssi-poor'
    },
    
    // 格式化最后连接时间
    formatLastConnectedTime(timestamp) {
      if (!timestamp) return ''
      
      const now = Date.now()
      const diff = now - timestamp
      
      if (diff < 60000) { // 1分钟内
        return '刚刚连接'
      } else if (diff < 3600000) { // 1小时内
        const minutes = Math.floor(diff / 60000)
        return `${minutes}分钟前`
      } else if (diff < 86400000) { // 24小时内
        const hours = Math.floor(diff / 3600000)
        return `${hours}小时前`
      } else { // 超过24小时
        const days = Math.floor(diff / 86400000)
        return `${days}天前`
      }
    },
    
    // 判断是否为慢阻肺设备
    isCOPDDevice(device) {
      if (!device) return false
      
      const deviceName = (device.name || device.localName || '').toLowerCase()
      const deviceId = (device.deviceId || '').toLowerCase()
      
      // 根据设备名称判断
      const copdKeywords = ['huxijia', '呼吸家', 'copd', 'lung', 'breath', 'respiratory']
      const hasCopdKeyword = copdKeywords.some(keyword => deviceName.includes(keyword))
      
      // 根据IMEI格式判断（呼吸家设备IMEI格式：B开头+10位数字）
      const isHuxijiaIMEI = /^b\d{9,10}$/i.test(deviceId)
      
      // 根据设备ID中是否包含特定前缀判断
      const hasCopdPrefix = deviceId.startsWith('b1163') || deviceId.startsWith('b116340')
      
      return hasCopdKeyword || isHuxijiaIMEI || hasCopdPrefix
    },
    
    // 获取设备显示名称
    getDeviceDisplayName(device) {
      if (!device) return '未知设备'
      
      let displayName = device.name || device.localName || '未知设备'
      
      // 如果是慢阻肺设备，优化显示名称
      if (this.isCOPDDevice(device)) {
        if (displayName === '未知设备' || displayName.toLowerCase().includes('unknown')) {
          displayName = '呼吸家设备'
        }
        
        // 如果设备名称中包含IMEI信息，提取并格式化
        const deviceId = device.deviceId || ''
        if (/^b\d{9,10}$/i.test(deviceId)) {
          displayName += ` (${deviceId.toUpperCase()})`
        }
      }
      
      return displayName
    }
  }
}
</script>

<style scoped>
.device-list {
  background: #f8f9fa;
  border-radius: 16rpx;
  overflow: hidden;
}

.list-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 30rpx;
  background: #fff;
  border-bottom: 2rpx solid #f0f0f0;
}

.header-title {
  font-size: 32rpx;
  font-weight: bold;
  color: #333;
}

.device-count {
  font-size: 24rpx;
  color: #999;
}

.scanning-indicator {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.scanning-text {
  font-size: 24rpx;
  color: #007aff;
}

.scanning-dot {
  width: 12rpx;
  height: 12rpx;
  background: #007aff;
  border-radius: 50%;
  animation: pulse 1.5s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.5; transform: scale(1.2); }
}

.device-section {
  margin-top: 20rpx;
  background: #fff;
  border-radius: 16rpx;
  overflow: hidden;
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 25rpx 30rpx;
  background: #f8f9fa;
  border-bottom: 2rpx solid #f0f0f0;
}

.section-title {
  font-size: 28rpx;
  font-weight: bold;
  color: #333;
}

.section-count {
  font-size: 22rpx;
  color: #666;
}

.device-items {
  display: flex;
  flex-direction: column;
}

.device-item {
  display: flex;
  align-items: center;
  padding: 25rpx 30rpx;
  border-bottom: 2rpx solid #f5f5f5;
  transition: all 0.3s ease;
  position: relative;
}

.device-item:last-child {
  border-bottom: none;
}

.device-item:active {
  background: #f8f9fa;
}

.device-item.connected {
  background: #e8f5e8;
  border-left: 6rpx solid #34c759;
}

.device-item.connecting {
  background: #fff3e0;
  border-left: 6rpx solid #ff9500;
}

.device-item.last-connected {
  background: #f0f8ff;
}

.device-status-indicator {
  margin-right: 20rpx;
}

.status-dot {
  width: 16rpx;
  height: 16rpx;
  border-radius: 50%;
  background: #ddd;
  transition: all 0.3s ease;
}

.status-dot.connected {
  background: #34c759;
  box-shadow: 0 0 0 4rpx rgba(52, 199, 89, 0.2);
}

.status-dot.connecting {
  background: #ff9500;
  animation: pulse 1s ease-in-out infinite;
}

.status-dot.bound {
  background: #007aff;
}

.status-dot.available {
  background: #999;
}

.device-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.device-name {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 5rpx;
}

.name-text {
  font-size: 28rpx;
  font-weight: bold;
  color: #333;
  flex: 1;
}

.device-badges {
  display: flex;
  gap: 8rpx;
}

.badge {
  padding: 4rpx 12rpx;
  border-radius: 12rpx;
  font-size: 20rpx;
  font-weight: 500;
}

.last-connected-badge {
  background: #e3f2fd;
  color: #1976d2;
}

.bound-badge {
  background: #e8f5e8;
  color: #2e7d32;
}

.copd-badge {
  background: #e3f2fd;
  color: #1976d2;
  font-weight: 600;
}

.device-id {
  font-size: 22rpx;
  color: #999;
  font-family: monospace;
}

.device-meta {
  display: flex;
  align-items: center;
  gap: 20rpx;
}

.device-rssi {
  font-size: 22rpx;
  font-weight: 500;
}

.rssi-excellent {
  color: #34c759;
}

.rssi-good {
  color: #30d158;
}

.rssi-fair {
  color: #ff9500;
}

.rssi-poor {
  color: #ff3b30;
}

.rssi-unknown {
  color: #999;
}

.last-time {
  font-size: 20rpx;
  color: #666;
}

.device-actions {
  display: flex;
  gap: 12rpx;
  margin-left: 20rpx;
}

.action-btn {
  padding: 12rpx 20rpx;
  border-radius: 8rpx;
  font-size: 22rpx;
  border: none;
  font-weight: 500;
  transition: all 0.3s ease;
  min-width: 80rpx;
  text-align: center;
}

.connect-btn {
  background: #007aff;
  color: #fff;
}

.connect-btn:active {
  background: #0056cc;
}

.disconnect-btn {
  background: #ff3b30;
  color: #fff;
}

.disconnect-btn:active {
  background: #d70015;
}

.connecting-btn {
  background: #ff9500;
  color: #fff;
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.connecting-spinner {
  width: 16rpx;
  height: 16rpx;
  border: 2rpx solid rgba(255, 255, 255, 0.3);
  border-top: 2rpx solid #fff;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.bind-btn {
  background: #34c759;
  color: #fff;
}

.bind-btn:active {
  background: #248a3d;
}

.unbind-btn {
  background: #ff9500;
  color: #fff;
}

.unbind-btn:active {
  background: #cc7700;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 80rpx 40rpx;
  background: #fff;
  border-radius: 16rpx;
}

.empty-icon {
  font-size: 80rpx;
  margin-bottom: 20rpx;
  opacity: 0.5;
}

.empty-text {
  font-size: 28rpx;
  color: #666;
  margin-bottom: 10rpx;
}

.empty-hint {
  font-size: 24rpx;
  color: #999;
}
</style>