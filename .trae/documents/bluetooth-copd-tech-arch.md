## 1. 架构设计

```mermaid
graph TD
    A[用户界面层] --> B[蓝牙服务层]
    B --> C[数据解析层]
    C --> D[本地存储层]
    D --> E[数据展示层]
    
    subgraph "前端应用"
        A
        E
    end
    
    subgraph "服务层"
        B
        C
    end
    
    subgraph "数据层"
        D
    end
    
    F[蓝牙设备] --> B
```

## 2. 技术描述

### 2.1 前端技术栈

* **框架**: uni-app (Vue3语法)

* **UI库**: uView-plus

* **状态管理**: Vuex

* **图表库**: uCharts

* **蓝牙API**: uni-app原生蓝牙API

### 2.2 开发工具

* **初始化工具**: HBuilder X

* **调试工具**: 微信开发者工具、Android Studio

* **打包工具**: HBuilder X云端打包

### 2.3 平台支持

* **Android**: 5.0+ (API 21+)

* **iOS**: 9.0+

* **微信小程序**: 基础库 2.9.0+

## 3. 路由定义

| 路由                      | 用途        |
| ----------------------- | --------- |
| /pages/index/index      | 主页，设备连接入口 |
| /pages/device/connect   | 设备连接页面    |
| /pages/monitor/realtime | 实时数据监测页面  |
| /pages/monitor/history  | 历史数据页面    |
| /pages/report/detail    | 数据报告页面    |

## 4. 蓝牙通信协议

### 4.1 设备扫描API

```javascript
// 初始化蓝牙适配器
uni.openBluetoothAdapter({
    success: function (res) {
        console.log('蓝牙适配器初始化成功')
    }
})

// 开始搜索设备
uni.startBluetoothDevicesDiscovery({
    services: ['FFF0'], // 慢阻肺设备服务UUID
    success: function (res) {
        console.log('开始搜索设备')
    }
})
```

### 4.2 设备连接API

```javascript
// 连接蓝牙设备
uni.createBLEConnection({
    deviceId: deviceId,
    success: function (res) {
        console.log('设备连接成功')
    }
})

// 获取服务
uni.getBLEDeviceServices({
    deviceId: deviceId,
    success: function (res) {
        console.log('设备服务:', res.services)
    }
})
```

### 4.3 数据接收API

```javascript
// 启用特征值通知
uni.notifyBLECharacteristicValueChange({
    deviceId: deviceId,
    serviceId: 'FFF0',
    characteristicId: 'FFF1',
    state: true,
    success: function (res) {
        console.log('启用通知成功')
    }
})

// 监听特征值变化
uni.onBLECharacteristicValueChange(function(res) {
    console.log('接收到数据:', res.value)
    // 解析数据
    parseCOPDData(res.value)
})
```

## 5. 数据模型定义

### 5.1 设备信息模型

```javascript
interface DeviceInfo {
    deviceId: string      // 设备ID
    name: string         // 设备名称
    RSSI: number        // 信号强度
    isConnected: boolean // 连接状态
    services: string[]   // 服务列表
}
```

### 5.2 慢阻肺数据模型

```javascript
interface COPDData {
    timestamp: number    // 时间戳
    breathRate: number   // 呼吸频率 (次/分钟)
    oxygenSat: number    // 血氧饱和度 (%)
    breathDepth: number  // 呼吸深度
    temperature: number  // 体温 (°C)
    heartRate: number    // 心率 (次/分钟)
    deviceId: string     // 设备ID
}
```

### 5.3 历史记录模型

```javascript
interface HistoryRecord {
    id: string           // 记录ID
    date: string         // 日期
    avgBreathRate: number // 平均呼吸频率
    avgOxygenSat: number // 平均血氧饱和度
    minBreathRate: number // 最低呼吸频率
    maxBreathRate: number // 最高呼吸频率
    abnormalCount: number // 异常次数
    deviceId: string     // 设备ID
}
```

## 6. 数据解析算法

### 6.1 数据包格式

慢阻肺设备数据包格式（16字节）：

```
[0-1]: 帧头 (0x55AA)
[2]:   数据类型
[3-4]: 呼吸频率
[5-6]: 血氧饱和度
[7-8]: 呼吸深度
[9-10]: 体温
[11-12]: 心率
[13-14]: 校验和
[15]: 帧尾 (0xBB)
```

### 6.2 数据解析函数

```javascript
function parseCOPDData(buffer) {
    const dataView = new DataView(buffer)
    
    // 验证帧头帧尾
    if (dataView.getUint16(0) !== 0x55AA || dataView.getUint8(15) !== 0xBB) {
        throw new Error('数据包格式错误')
    }
    
    // 计算校验和
    let checksum = 0
    for (let i = 2; i < 13; i++) {
        checksum += dataView.getUint8(i)
    }
    
    if (checksum !== dataView.getUint16(13)) {
        throw new Error('校验和错误')
    }
    
    return {
        breathRate: dataView.getUint16(3),
        oxygenSat: dataView.getUint16(5),
        breathDepth: dataView.getUint16(7),
        temperature: dataView.getUint16(9) / 10,
        heartRate: dataView.getUint16(11)
    }
}
```

## 7. 异常处理机制

### 7.1 蓝牙异常处理

```javascript
// 蓝牙状态监听
uni.onBluetoothAdapterStateChange(function(res) {
    if (!res.available) {
        // 蓝牙不可用
        showToast('蓝牙不可用，请检查设备')
    }
})

// 连接断开监听
uni.onBLEConnectionStateChange(function(res) {
    if (!res.connected) {
        // 连接断开
        handleDisconnection(res.deviceId)
    }
})
```

### 7.2 数据异常处理

```javascript
function validateCOPDData(data) {
    const errors = []
    
    if (data.breathRate < 8 || data.breathRate > 40) {
        errors.push('呼吸频率异常')
    }
    
    if (data.oxygenSat < 85 || data.oxygenSat > 100) {
        errors.push('血氧饱和度异常')
    }
    
    if (data.heartRate < 40 || data.heartRate > 180) {
        errors.push('心率异常')
    }
    
    return errors
}
```

## 8. 性能优化

### 8.1 数据缓存策略

* 实时数据：内存缓存，30秒更新一次

* 历史数据：本地存储，按日期分组

* 图表数据：按需加载，支持分页

### 8.2 蓝牙连接优化

* 自动重连机制：断线后5秒内尝试重连

* 连接池管理：最多保持3个设备连接

* 信号强度过滤：优先连接信号强的设备

