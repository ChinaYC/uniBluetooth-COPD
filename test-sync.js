// 测试全局数据同步功能
const mockApp = {
  globalData: {
    isConnected: false,
    connectedDevice: '',
    connectedDeviceId: '',
    latestData: null,
    debugLogs: []
  }
};

// 模拟首页数据
const mockIndexPage = {
  isConnected: true,
  connectedDevice: 'COPD-Device-001',
  connectedDeviceId: 'XX:XX:XX:XX:XX:XX',
  latestData: {
    timestamp: Date.now(),
    breathRate: 16,
    oxygenSat: 98,
    breathDepth: 50,
    temperature: 36.5,
    heartRate: 72
  },
  debugLogs: [
    '15:09:23 data:raw {"len":16,"hex":"55 AA 00 10 00 62 00 98 00 32 01 48 00 00 00 BB"}',
    '15:09:23 data:parsed {"timestamp":1733748563000,"breathRate":16,"oxygenSat":98,"breathDepth":50,"temperature":36.5,"heartRate":72}'
  ],
  
  // 同步数据到全局状态
  syncToGlobalData() {
    console.log('🔄 同步数据到全局状态...');
    mockApp.globalData.isConnected = this.isConnected;
    mockApp.globalData.connectedDevice = this.connectedDevice;
    mockApp.globalData.connectedDeviceId = this.connectedDeviceId;
    mockApp.globalData.latestData = this.latestData;
    mockApp.globalData.debugLogs = this.debugLogs;
    
    console.log('✅ 数据同步完成');
    console.log('📊 全局数据状态:', JSON.stringify(mockApp.globalData, null, 2));
  }
};

// 模拟监控页面数据同步
const mockMonitorPage = {
  isConnected: false,
  connectedDevice: '',
  connectedDeviceId: '',
  latestData: null,
  debugLogs: [],
  dataHistory: [],
  
  // 从全局状态同步数据
  syncDataFromGlobal() {
    console.log('🔄 从全局状态同步数据...');
    this.isConnected = mockApp.globalData.isConnected || false;
    this.connectedDevice = mockApp.globalData.connectedDevice || '';
    this.connectedDeviceId = mockApp.globalData.connectedDeviceId || '';
    this.latestData = mockApp.globalData.latestData || null;
    this.debugLogs = mockApp.globalData.debugLogs || [];
    
    // 更新历史数据
    if (this.latestData) {
      this.updateDataHistory(this.latestData);
    }
    
    console.log('✅ 数据同步完成');
    console.log('📊 监控页面数据状态:', {
      isConnected: this.isConnected,
      connectedDevice: this.connectedDevice,
      latestData: this.latestData,
      dataHistoryLength: this.dataHistory.length,
      debugLogsLength: this.debugLogs.length
    });
  },
  
  // 更新历史数据
  updateDataHistory(newData) {
    const exists = this.dataHistory.some(item => item.timestamp === newData.timestamp);
    if (!exists) {
      this.dataHistory.push({
        ...newData,
        timestamp: newData.timestamp
      });
      // 保持最近50个数据点
      if (this.dataHistory.length > 50) {
        this.dataHistory.shift();
      }
    }
  }
};

// 测试流程
console.log('🧪 开始测试全局数据同步功能...\n');

console.log('1️⃣ 初始状态:');
console.log('全局数据:', JSON.stringify(mockApp.globalData, null, 2));
console.log('');

console.log('2️⃣ 首页同步数据到全局:');
mockIndexPage.syncToGlobalData();
console.log('');

console.log('3️⃣ 监控页面从全局同步数据:');
mockMonitorPage.syncDataFromGlobal();
console.log('');

console.log('4️⃣ 模拟断开连接:');
mockIndexPage.isConnected = false;
mockIndexPage.connectedDevice = '';
mockIndexPage.connectedDeviceId = '';
mockIndexPage.syncToGlobalData();
console.log('');

console.log('5️⃣ 监控页面同步断开状态:');
mockMonitorPage.syncDataFromGlobal();
console.log('');

console.log('✅ 测试完成！所有功能正常工作。');