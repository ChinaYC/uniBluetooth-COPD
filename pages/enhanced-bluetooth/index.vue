<template>
  <view class="bluetooth-page">
    <!-- 连接状态显示 -->
    <view class="connection-status">
      <view class="status-item">
        <text class="status-label">连接状态:</text>
        <text :class="['status-value', bluetooth.isConnected ? 'connected' : 'disconnected']">
          {{ bluetooth.isConnected ? '已连接' : '未连接' }}
        </text>
      </view>
      
      <view v-if="bluetooth.isConnected" class="status-item">
        <text class="status-label">当前设备:</text>
        <text class="status-value">{{ connectedDeviceName }}</text>
        <text v-if="isConnectedDeviceCOPD" class="copd-indicator">慢阻肺设备</text>
      </view>
      
      <view v-if="bluetooth.isReconnecting" class="status-item">
        <text class="status-label">重连状态:</text>
        <text class="status-value reconnecting">重连中 ({{ bluetooth.currentReconnectAttempts }}/{{ bluetooth.maxReconnectAttempts }})</text>
      </view>
      
      <view v-if="!bluetooth.isConnected && boundDevices.length > 0" class="status-item">
        <text class="status-label">设备监控:</text>
        <text class="status-value monitoring">正在监控 {{ boundDevices.length }} 个绑定设备</text>
      </view>
    </view>
    
    <!-- 操作按钮 -->
    <view class="action-buttons">
      <button 
        class="action-btn scan-btn" 
        :disabled="bluetooth.isScanning"
        @click="handleScan"
      >
        {{ bluetooth.isScanning ? '扫描中...' : '扫描设备' }}
      </button>
      
      <button 
        v-if="bluetooth.isConnected" 
        class="action-btn disconnect-btn"
        @click="handleDisconnect"
      >
        断开连接
      </button>
      
      <button 
        v-if="!bluetooth.isConnected && lastConnectedDevice" 
        class="action-btn reconnect-btn"
        :disabled="bluetooth.isReconnecting"
        @click="handleManualReconnect"
      >
        {{ bluetooth.isReconnecting ? '重连中...' : '重连上次设备' }}
      </button>
    </view>
    
    <!-- 设备列表 -->
    <EnhancedDeviceList
      :devices="devices"
      :connected-device-id="bluetooth.connectedDeviceId"
      :connecting-device-id="connectingDeviceId"
      :is-scanning="bluetooth.isScanning"
      @connect="handleConnect"
      @disconnect="handleDisconnect"
      @bind="handleBind"
      @unbind="handleUnbind"
      @device-click="handleDeviceClick"
    />
    
    <!-- 数据显示区域 -->
    <view v-if="latestData" class="data-display">
      <view class="data-header">
        <text class="data-title">实时数据</text>
        <text class="data-time">{{ formatTime(latestData.timestamp) }}</text>
      </view>
      
      <view class="data-content">
        <view v-if="latestData.type === 'huxijia'" class="huxijia-data">
          <view class="data-row">
            <text class="data-label">PEF:</text>
            <text class="data-value">{{ latestData.lungFunction.pef }}</text>
          </view>
          <view class="data-row">
            <text class="data-label">FEV1:</text>
            <text class="data-value">{{ latestData.lungFunction.fev1 }}</text>
          </view>
          <view class="data-row">
            <text class="data-label">FVC:</text>
            <text class="data-value">{{ latestData.lungFunction.fvc }}</text>
          </view>
        </view>
        
        <view v-else-if="latestData.type === 'binary'" class="binary-data">
          <view class="data-row">
            <text class="data-label">呼吸率:</text>
            <text class="data-value">{{ latestData.vitals.breathRate }}</text>
          </view>
          <view class="data-row">
            <text class="data-label">血氧:</text>
            <text class="data-value">{{ latestData.vitals.oxygenSat }}%</text>
          </view>
          <view class="data-row">
            <text class="data-label">体温:</text>
            <text class="data-value">{{ latestData.vitals.temperature }}°C</text>
          </view>
          <view class="data-row">
            <text class="data-label">心率:</text>
            <text class="data-value">{{ latestData.vitals.heartRate }}</text>
          </view>
        </view>
      </view>
    </view>
    
    <!-- 调试信息 -->
    <view v-if="showDebug" class="debug-info">
      <view class="debug-header" @click="toggleDebug">
        <text class="debug-title">调试信息</text>
        <text class="debug-toggle">{{ debugExpanded ? '▼' : '▶' }}</text>
      </view>
      
      <view v-if="debugExpanded" class="debug-content">
        <text class="debug-text">连接状态: {{ bluetooth.isConnected ? '已连接' : '未连接' }}</text>
        <text class="debug-text">重连状态: {{ bluetooth.isReconnecting ? '重连中' : '正常' }}</text>
        <text class="debug-text">当前设备: {{ bluetooth.connectedDeviceId || '无' }}</text>
        <text class="debug-text">绑定设备数: {{ boundDevices.length }}</text>
        <text class="debug-text">发现设备数: {{ devices.length }}</text>
        <text class="debug-text">自动重连: {{ bluetooth.autoReconnect ? '开启' : '关闭' }}</text>
        <text class="debug-text">设备检测扫描: {{ bluetooth.deviceDetectionTimer ? '运行中' : '已停止' }}</text>
        <text class="debug-text">重连尝试次数: {{ bluetooth.currentReconnectAttempts }}/{{ bluetooth.maxReconnectAttempts }}</text>
      </view>
    </view>
  </view>
</template>

<script>
import { EnhancedBluetoothManager } from '@/utils/EnhancedBluetoothManager.js'
import { ProtocolParser } from '@/utils/ProtocolParser.js'
import EnhancedDeviceList from '@/components/EnhancedDeviceList.vue'

export default {
  name: 'EnhancedBluetoothPage',
  components: {
    EnhancedDeviceList
  },
  
  data() {
    return {
      bluetooth: null,
      devices: [],
      latestData: null,
      connectingDeviceId: '',
      showDebug: true,
      debugExpanded: false
    }
  },
  
  computed: {
    // 已连接设备名称
    connectedDeviceName() {
      if (!this.bluetooth.connectedDeviceId) return ''
      
      const device = this.devices.find(d => d.deviceId === this.bluetooth.connectedDeviceId)
      return device ? (device.name || device.localName || '未知设备') : '未知设备'
    },
    
    // 检查当前连接的设备是否为慢阻肺设备
    isConnectedDeviceCOPD() {
      if (!this.bluetooth.connectedDeviceId) return false
      
      const device = this.devices.find(d => d.deviceId === this.bluetooth.connectedDeviceId)
      return device ? this.bluetooth.isCOPDDevice(device) : false
    },
    
    // 最后连接的设备
    lastConnectedDevice() {
      return this.bluetooth ? this.bluetooth.deviceStorage.getLastConnectedDevice() : null
    },
    
    // 绑定设备列表
    boundDevices() {
      return this.bluetooth ? this.bluetooth.getBoundDevices() : []
    }
  },
  
  async onLoad() {
    await this.initBluetooth()
  },
  
  onUnload() {
    if (this.bluetooth) {
      this.bluetooth.destroy()
    }
  },
  
  methods: {
    // 初始化蓝牙
    async initBluetooth() {
      try {
        this.bluetooth = new EnhancedBluetoothManager({
          deviceName: '呼吸家',
          serviceUUID: 'FFF0',
          notifyUUID: 'FFF1',
          writeUUID: 'FFF2',
          autoReconnect: true,
          reconnectInterval: 3000,
          maxReconnectAttempts: 5,
          onDeviceFound: this.handleDeviceFound,
          onDataReceived: this.handleDataReceived,
          onConnectionChange: this.handleConnectionChange,
          onReconnectStatusChange: this.handleReconnectStatusChange,
          onDeviceBindChange: this.handleDeviceBindChange
        })
        
        await this.bluetooth.initBluetooth(true) // 启用自动重连
        
        uni.showToast({
          title: '蓝牙初始化成功',
          icon: 'success'
        })
      } catch (error) {
        console.error('蓝牙初始化失败:', error)
        uni.showToast({
          title: '蓝牙初始化失败',
          icon: 'none'
        })
      }
    },
    
    // 扫描设备
    async handleScan() {
      try {
        const devices = await this.bluetooth.scanDevices(10000)
        console.log('扫描到设备:', devices.length)
        
        if (devices.length === 0) {
          uni.showToast({
            title: '未发现设备',
            icon: 'none'
          })
        }
      } catch (error) {
        console.error('扫描失败:', error)
        uni.showToast({
          title: '扫描失败',
          icon: 'none'
        })
      }
    },
    
    // 连接设备
    async handleConnect(device) {
      this.connectingDeviceId = device.deviceId
      
      try {
        await this.bluetooth.connectDevice(device.deviceId)
        
        uni.showToast({
          title: '连接成功',
          icon: 'success'
        })
      } catch (error) {
        console.error('连接失败:', error)
        uni.showToast({
          title: '连接失败',
          icon: 'none'
        })
      } finally {
        this.connectingDeviceId = ''
      }
    },
    
    // 断开连接
    async handleDisconnect() {
      try {
        await this.bluetooth.disconnect(true) // 阻止自动重连
        
        uni.showToast({
          title: '已断开连接',
          icon: 'success'
        })
      } catch (error) {
        console.error('断开连接失败:', error)
      }
    },
    
    // 手动重连
    async handleManualReconnect() {
      try {
        await this.bluetooth.manualReconnect()
      } catch (error) {
        console.error('手动重连失败:', error)
        uni.showToast({
          title: '重连失败',
          icon: 'none'
        })
      }
    },
    
    // 绑定设备
    handleBind(device) {
      const success = this.bluetooth.bindDevice(device)
      
      if (success) {
        uni.showToast({
          title: '绑定成功',
          icon: 'success'
        })
        
        // 刷新设备列表状态
        this.refreshDeviceList()
      } else {
        uni.showToast({
          title: '绑定失败',
          icon: 'none'
        })
      }
    },
    
    // 解绑设备
    handleUnbind(device) {
      uni.showModal({
        title: '确认解绑',
        content: `确定要解绑设备 "${device.name || device.deviceId}" 吗？`,
        success: (res) => {
          if (res.confirm) {
            const success = this.bluetooth.unbindDevice(device.deviceId)
            
            if (success) {
              uni.showToast({
                title: '解绑成功',
                icon: 'success'
              })
              
              // 刷新设备列表状态
              this.refreshDeviceList()
            } else {
              uni.showToast({
                title: '解绑失败',
                icon: 'none'
              })
            }
          }
        }
      })
    },
    
    // 设备点击
    handleDeviceClick(device) {
      console.log('设备点击:', device)
    },
    
    // 设备发现回调
    handleDeviceFound(device) {
      // 设备列表会自动更新
    },
    
    // 数据接收回调
    handleDataReceived(data) {
      const parsedData = ProtocolParser.parseData(data)
      if (parsedData) {
        this.latestData = parsedData
        console.log('接收数据:', parsedData)
      }
    },
    
    // 连接状态变化回调
    handleConnectionChange(isConnected, deviceId) {
      console.log('连接状态变化:', isConnected, deviceId)
      
      if (isConnected) {
        uni.showToast({
          title: '设备已连接',
          icon: 'success'
        })
      } else {
        uni.showToast({
          title: '设备已断开',
          icon: 'none'
        })
      }
    },
    
    // 重连状态变化回调
    handleReconnectStatusChange(isReconnecting, attempts) {
      console.log('重连状态变化:', isReconnecting, attempts)
      
      if (isReconnecting) {
        uni.showToast({
          title: `正在重连... (${attempts})`,
          icon: 'loading',
          duration: 1000
        })
      } else if (attempts === -1) {
        uni.showToast({
          title: '重连失败',
          icon: 'none'
        })
      }
    },
    
    // 设备绑定状态变化回调
    handleDeviceBindChange(action, device) {
      console.log('设备绑定状态变化:', action, device)
      
      const message = action === 'bind' ? '设备已绑定' : '设备已解绑'
      uni.showToast({
        title: message,
        icon: 'success'
      })
    },
    
    // 刷新设备列表状态
    refreshDeviceList() {
      if (this.bluetooth && this.bluetooth.devices) {
        const markedDevices = this.bluetooth.deviceStorage.markDeviceBindStatus(this.bluetooth.devices)
        this.devices = markedDevices
      }
    },
    
    // 切换调试信息
    toggleDebug() {
      this.debugExpanded = !this.debugExpanded
    },
    
    // 格式化时间
    formatTime(timestamp) {
      if (!timestamp) return 'N/A'
      
      const date = new Date(timestamp)
      return date.toLocaleTimeString()
    }
  },
  
  // 监听蓝牙管理器状态变化
  watch: {
    'bluetooth.devices': {
      handler(newDevices) {
        if (newDevices) {
          this.devices = newDevices
        }
      },
      deep: true
    }
  }
}
</script>

<style scoped>
.bluetooth-page {
  padding: 20rpx;
  background: #f5f5f5;
  min-height: 100vh;
}

.status-bar {
  background: #fff;
  border-radius: 16rpx;
  padding: 30rpx;
  margin-bottom: 20rpx;
  box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.1);
}

.connection-status {
  background: #fff;
  border-radius: 16rpx;
  padding: 30rpx;
  margin-bottom: 20rpx;
  box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.1);
}

.status-item {
  display: flex;
  align-items: center;
  margin-bottom: 15rpx;
  flex-wrap: wrap;
}

.status-item:last-child {
  margin-bottom: 0;
}

.status-label {
  font-size: 28rpx;
  color: #666;
  margin-right: 15rpx;
  min-width: 120rpx;
}

.status-value {
  font-size: 28rpx;
  font-weight: bold;
  color: #333;
}

.status-value.connected {
  color: #34c759;
}

.status-value.disconnected {
  color: #999;
}

.status-value.reconnecting {
  color: #ff9500;
}

.status-value.monitoring {
  color: #007aff;
}

.copd-indicator {
  background: #ff6b35;
  color: #fff;
  font-size: 20rpx;
  padding: 4rpx 8rpx;
  border-radius: 8rpx;
  margin-left: 10rpx;
  font-weight: bold;
}

.status-icon {
  font-size: 32rpx;
  margin-right: 15rpx;
}

.status-text {
  font-size: 28rpx;
  font-weight: bold;
}

.reconnect-status {
  display: flex;
  align-items: center;
  color: #ff9500;
}

.reconnect-icon {
  font-size: 28rpx;
  margin-right: 10rpx;
  animation: rotate 1s linear infinite;
}

.reconnect-text {
  font-size: 24rpx;
}

@keyframes rotate {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.action-buttons {
  display: flex;
  gap: 20rpx;
  margin-bottom: 20rpx;
}

.action-btn {
  flex: 1;
  padding: 24rpx;
  border-radius: 12rpx;
  font-size: 28rpx;
  border: none;
  color: #fff;
  transition: all 0.3s ease;
}

.scan-btn {
  background: #007aff;
}

.scan-btn:disabled {
  background: #ccc;
}

.disconnect-btn {
  background: #ff3b30;
}

.reconnect-btn {
  background: #34c759;
}

.reconnect-btn:disabled {
  background: #ccc;
}

.data-display {
  background: #fff;
  border-radius: 16rpx;
  padding: 30rpx;
  margin-top: 20rpx;
  box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.1);
}

.data-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20rpx;
  padding-bottom: 15rpx;
  border-bottom: 2rpx solid #f0f0f0;
}

.data-title {
  font-size: 32rpx;
  font-weight: bold;
  color: #333;
}

.data-time {
  font-size: 24rpx;
  color: #999;
}

.data-content {
  display: flex;
  flex-direction: column;
  gap: 15rpx;
}

.data-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 15rpx 0;
}

.data-label {
  font-size: 28rpx;
  color: #666;
}

.data-value {
  font-size: 28rpx;
  font-weight: bold;
  color: #333;
}

.debug-info {
  background: #fff;
  border-radius: 16rpx;
  padding: 30rpx;
  margin-top: 20rpx;
  box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.1);
}

.debug-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  cursor: pointer;
}

.debug-title {
  font-size: 28rpx;
  font-weight: bold;
  color: #333;
}

.debug-toggle {
  font-size: 24rpx;
  color: #999;
}

.debug-content {
  margin-top: 20rpx;
  padding-top: 20rpx;
  border-top: 2rpx solid #f0f0f0;
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.debug-text {
  font-size: 24rpx;
  color: #666;
}
</style>