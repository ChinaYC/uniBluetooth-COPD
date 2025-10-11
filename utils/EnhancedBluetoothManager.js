// utils/EnhancedBluetoothManager.js
import { deviceStorage } from './DeviceStorage.js'

/**
 * 增强版蓝牙管理器
 * 支持设备绑定、自动重连、断线重连等功能
 */
export class EnhancedBluetoothManager {
    constructor(options = {}) {
        // 基础配置
        this.deviceName = options.deviceName || '目标设备'
        this.serviceUUID = options.serviceUUID || 'FFF0'
        this.notifyUUID = options.notifyUUID || 'FFF1'
        this.writeUUID = options.writeUUID || 'FFF2'
        
        // 状态管理
        this.isConnected = false
        this.isScanning = false
        this.isReconnecting = false
        this.connectedDeviceId = ''
        this.connectedServiceId = ''
        this.notifyCharacteristicId = ''
        this.writeCharacteristicId = ''
        this.devices = []
        
        // 重连配置
        this.autoReconnect = options.autoReconnect !== false // 默认开启自动重连
        this.reconnectInterval = options.reconnectInterval || 3000 // 重连间隔(ms)
        this.maxReconnectAttempts = options.maxReconnectAttempts || 5 // 最大重连次数
        this.currentReconnectAttempts = 0
        this.reconnectTimer = null
        this.deviceDetectionTimer = null // 设备检测定时器
        
        // 设备存储实例
        this.deviceStorage = deviceStorage
        
        // 回调函数
        this.onDeviceFound = options.onDeviceFound || (() => {})
        this.onDataReceived = options.onDataReceived || (() => {})
        this.onConnectionChange = options.onConnectionChange || (() => {})
        this.onReconnectStatusChange = options.onReconnectStatusChange || (() => {})
        this.onDeviceBindChange = options.onDeviceBindChange || (() => {})
    }
    
    /**
     * 获取蓝牙设备列表（包含连接状态）
     * @returns {Promise<Array>} 设备列表
     */
    getBluetoothDevices() {
        return new Promise((resolve, reject) => {
            uni.getBluetoothDevices({
                success: (res) => {
                    resolve(res.devices || [])
                },
                fail: (error) => {
                    console.warn('获取蓝牙设备列表失败:', error)
                    resolve([]) // 失败时返回空数组，不阻断流程
                }
            })
        })
    }

    /**
     * 初始化蓝牙
     * @param {boolean} autoReconnectLast 是否自动重连最后连接的设备
     * @returns {Promise<boolean>}
     */
    async initBluetooth(autoReconnectLast = true) {
        try {
            await this.openBluetoothAdapter()
            this.startListeners()
            
            // 自动重连最后连接的设备
            if (autoReconnectLast && this.autoReconnect) {
                setTimeout(() => {
                    this.attemptAutoReconnect()
                }, 1000) // 延迟1秒后尝试重连
            }
            
            // 启动设备检测扫描
            this.startDeviceDetectionScan()
            
            return true
        } catch (error) {
            console.error('蓝牙初始化失败:', error)
            throw error
        }
    }
    
    /**
     * 打开蓝牙适配器
     * @returns {Promise<void>}
     */
    /**
     * 通用蓝牙API调用封装
     * @param {string} apiName API名称
     * @param {Object} options 调用参数
     * @param {string} successMsg 成功日志信息
     * @param {string} errorMsg 错误日志信息
     * @returns {Promise}
     */
    callBluetoothAPI(apiName, options = {}, successMsg = '', errorMsg = '') {
        return new Promise((resolve, reject) => {
            uni[apiName]({
                ...options,
                success: (res) => {
                    if (successMsg) console.log(successMsg, res)
                    resolve(res)
                },
                fail: (error) => {
                    if (errorMsg) console.error(errorMsg, error)
                    reject(error)
                }
            })
        })
    }

    /**
     * 初始化蓝牙适配器
     * @returns {Promise<void>}
     */
    openBluetoothAdapter() {
        return this.callBluetoothAPI(
            'openBluetoothAdapter',
            {},
            '蓝牙适配器初始化成功',
            '蓝牙适配器初始化失败:'
        )
    }
    
    /**
     * 扫描设备
     * @param {number} timeout 扫描超时时间
     * @returns {Promise<Array>}
     */
    async scanDevices(timeout = 10000) {
        if (this.isScanning) {
            console.log('正在扫描中，跳过重复扫描')
            return this.devices
        }
        
        this.isScanning = true
        this.devices = []
        
        try {
            await this.startBluetoothDevicesDiscovery()
            
            return new Promise((resolve) => {
                setTimeout(() => {
                    this.stopScan()
                    
                    // 对设备列表进行排序和标记
                    const sortedDevices = this.deviceStorage.sortDeviceList(this.devices)
                    const markedDevices = this.deviceStorage.markDeviceBindStatus(sortedDevices)
                    this.devices = markedDevices
                    
                    resolve(this.devices)
                }, timeout)
            })
        } catch (error) {
            this.isScanning = false
            throw error
        }
    }
    
    /**
     * 开始蓝牙设备发现
     * @returns {Promise<void>}
     */
    startBluetoothDevicesDiscovery() {
        return this.callBluetoothAPI(
            'startBluetoothDevicesDiscovery',
            { allowDuplicatesKey: false },
            '开始扫描蓝牙设备',
            '开始扫描失败:'
        )
    }

    /**
     * 停止扫描
     */
    stopScan() {
        if (this.isScanning) {
            uni.stopBluetoothDevicesDiscovery()
            this.isScanning = false
            console.log('停止扫描蓝牙设备')
        }
    }
    
    /**
     * 连接设备
     * @param {string} deviceId 设备ID
     * @param {boolean} bindDevice 是否绑定设备
     * @returns {Promise<boolean>}
     */
    async connectDevice(deviceId, bindDevice = false) {
        if (this.isConnected && this.connectedDeviceId === deviceId) {
            console.log('设备已连接')
            return true
        }
        
        try {
            // 如果已连接其他设备，先断开
            if (this.isConnected) {
                await this.disconnect()
            }
            
            // 停止扫描
            this.stopScan()
            
            // 建立连接
            await this.createBLEConnection(deviceId)
            
            // 获取服务和特征值
            await this.setupServices(deviceId)
            
            // 更新连接状态
            this.connectedDeviceId = deviceId
            this.isConnected = true
            this.currentReconnectAttempts = 0 // 重置重连次数
            
            // 绑定设备（如果需要）
            if (bindDevice) {
                const device = this.devices.find(d => d.deviceId === deviceId)
                if (device) {
                    this.bindDevice(device)
                }
            }
            
            // 更新最后连接时间
            this.deviceStorage.updateLastConnected(deviceId)
            
            // 触发连接状态变化回调
            this.onConnectionChange(true, deviceId)
            
            console.log('设备连接成功:', deviceId)
            return true
        } catch (error) {
            console.error('设备连接失败:', error)
            this.isConnected = false
            this.connectedDeviceId = ''
            throw error
        }
    }
    
    /**
     * 建立BLE连接
     * @param {string} deviceId 设备ID
     * @returns {Promise<void>}
     */
    createBLEConnection(deviceId) {
        return new Promise((resolve, reject) => {
            uni.createBLEConnection({
                deviceId,
                success: () => {
                    console.log('BLE连接建立成功')
                    resolve()
                },
                fail: (error) => {
                    // 如果设备已经连接，视为成功
                    if (error.errMsg && error.errMsg.includes('already connect')) {
                        console.log('设备已连接，跳过重复连接')
                        resolve()
                    } else {
                        reject(error)
                    }
                }
            })
        })
    }
    
    /**
     * 设置服务和特征值
     * @param {string} deviceId 设备ID
     * @returns {Promise<void>}
     */
    async setupServices(deviceId) {
        try {
            // 获取服务
            const services = await this.getBLEDeviceServices(deviceId)
            const targetService = this.findTargetService(services)
            
            if (!targetService) {
                throw new Error('未找到目标服务')
            }
            
            this.connectedServiceId = targetService.uuid
            
            // 获取特征值
            const characteristics = await this.getBLEDeviceCharacteristics(deviceId, targetService.uuid)
            const { notifyChar, writeChar } = this.findTargetCharacteristics(characteristics)
            
            if (!notifyChar || !writeChar) {
                throw new Error('未找到目标特征值')
            }
            
            this.notifyCharacteristicId = notifyChar.uuid
            this.writeCharacteristicId = writeChar.uuid
            
            // 启用通知
            await this.notifyBLECharacteristicValueChange(deviceId, targetService.uuid, notifyChar.uuid, true)
            
            console.log('服务和特征值设置完成')
        } catch (error) {
            console.error('设置服务失败:', error)
            throw error
        }
    }
    
    /**
     * 获取设备服务
     * @param {string} deviceId 设备ID
     * @returns {Promise<Array>}
     */
    getBLEDeviceServices(deviceId) {
        return this.callBluetoothAPI(
            'getBLEDeviceServices',
            { deviceId },
            '',
            '获取设备服务失败:'
        ).then(res => res.services)
    }

    /**
     * 获取设备特征值
     * @param {string} deviceId 设备ID
     * @param {string} serviceId 服务ID
     * @returns {Promise<Array>}
     */
    getBLEDeviceCharacteristics(deviceId, serviceId) {
        return this.callBluetoothAPI(
            'getBLEDeviceCharacteristics',
            { deviceId, serviceId },
            '',
            '获取设备特征值失败:'
        ).then(res => res.characteristics)
    }

    /**
     * 启用/禁用特征值通知
     * @param {string} deviceId 设备ID
     * @param {string} serviceId 服务ID
     * @param {string} characteristicId 特征值ID
     * @param {boolean} state 启用状态
     * @returns {Promise<void>}
     */
    notifyBLECharacteristicValueChange(deviceId, serviceId, characteristicId, state) {
        return this.callBluetoothAPI(
            'notifyBLECharacteristicValueChange',
            { deviceId, serviceId, characteristicId, state },
            '',
            '设置特征值通知失败:'
        )
    }
    
    /**
     * 查找目标服务
     * @param {Array} services 服务列表
     * @returns {Object|null}
     */
    findTargetService(services) {
        // 优先查找包含指定UUID的服务
        let targetService = services.find(service => 
            service.uuid.toUpperCase().includes(this.serviceUUID.toUpperCase())
        )
        
        // 如果没找到，使用第一个主服务
        if (!targetService) {
            targetService = services.find(service => service.isPrimary)
        }
        
        // 如果还没找到，使用第一个服务
        if (!targetService && services.length > 0) {
            targetService = services[0]
        }
        
        return targetService
    }
    
    /**
     * 查找目标特征值
     * @param {Array} characteristics 特征值列表
     * @returns {Object}
     */
    findTargetCharacteristics(characteristics) {
        let notifyChar = null
        let writeChar = null
        
        // 查找通知特征值
        notifyChar = characteristics.find(char => 
            char.uuid.toUpperCase().includes(this.notifyUUID.toUpperCase())
        )
        if (!notifyChar) {
            notifyChar = characteristics.find(char => 
                char.properties.notify || char.properties.indicate
            )
        }
        
        // 查找写入特征值
        writeChar = characteristics.find(char => 
            char.uuid.toUpperCase().includes(this.writeUUID.toUpperCase())
        )
        if (!writeChar) {
            writeChar = characteristics.find(char => 
                char.properties.write || char.properties.writeNoResponse
            )
        }
        
        return { notifyChar, writeChar }
    }
    
    /**
     * 发送数据
     * @param {ArrayBuffer|string} data 要发送的数据
     * @returns {Promise<void>}
     */
    async sendData(data) {
        if (!this.isConnected) {
            throw new Error('设备未连接')
        }
        
        const buffer = typeof data === 'string' 
            ? new TextEncoder().encode(data).buffer
            : data
            
        return new Promise((resolve, reject) => {
            uni.writeBLECharacteristicValue({
                deviceId: this.connectedDeviceId,
                serviceId: this.connectedServiceId,
                characteristicId: this.writeCharacteristicId,
                value: buffer,
                success: resolve,
                fail: reject
            })
        })
    }
    
    /**
     * 断开连接
     * @param {boolean} preventReconnect 是否阻止自动重连
     */
    async disconnect(preventReconnect = false) {
        try {
            // 清除重连定时器
            if (this.reconnectTimer) {
                clearTimeout(this.reconnectTimer)
                this.reconnectTimer = null
            }
            
            if (preventReconnect) {
                this.autoReconnect = false
            }
            
            if (this.connectedDeviceId) {
                await this.closeBLEConnection(this.connectedDeviceId)
            }
            
            this.resetConnectionState()
            console.log('设备断开连接')
        } catch (error) {
            console.error('断开连接失败:', error)
            this.resetConnectionState()
        }
    }
    
    /**
     * 关闭BLE连接
     * @param {string} deviceId 设备ID
     * @returns {Promise<void>}
     */
    closeBLEConnection(deviceId) {
        return this.callBluetoothAPI(
            'closeBLEConnection',
            { deviceId },
            '',
            '关闭连接失败:'
        ).catch(() => {
            // 即使失败也继续执行，不抛出错误
            console.log('连接已关闭或不存在')
        })
    }
    
    /**
     * 重置连接状态
     */
    resetConnectionState() {
        this.isConnected = false
        this.isReconnecting = false
        this.connectedDeviceId = ''
        this.connectedServiceId = ''
        this.notifyCharacteristicId = ''
        this.writeCharacteristicId = ''
        this.onConnectionChange(false)
    }
    
    /**
     * 设备操作通用方法
     * @param {string} action 操作类型 ('bind' | 'unbind')
     * @param {Object|string} deviceOrId 设备对象或设备ID
     * @returns {boolean}
     */
    handleDeviceOperation(action, deviceOrId) {
        let success = false
        let device = null
        
        if (action === 'bind') {
            device = deviceOrId
            success = this.deviceStorage.bindDevice(device)
            if (success) {
                console.log(`设备绑定成功: ${device.name || device.deviceId}`)
            }
        } else if (action === 'unbind') {
            const deviceId = deviceOrId
            device = this.deviceStorage.getBoundDevice(deviceId)
            success = this.deviceStorage.unbindDevice(deviceId)
            if (success && device) {
                console.log(`设备解绑成功: ${device.name || deviceId}`)
            }
        }
        
        if (success && device) {
            this.onDeviceBindChange(action, device)
        }
        
        return success
    }

    /**
     * 绑定设备
     * @param {Object} device 设备信息
     * @returns {boolean}
     */
    bindDevice(device) {
        return this.handleDeviceOperation('bind', device)
    }

    /**
     * 解绑设备
     * @param {string} deviceId 设备ID
     * @returns {boolean}
     */
    unbindDevice(deviceId) {
        return this.handleDeviceOperation('unbind', deviceId)
    }
    
    /**
     * 尝试自动重连
     */
    async attemptAutoReconnect() {
        // 检查是否应该进行自动重连
        if (!this.autoReconnect || this.isConnected || this.isReconnecting) {
            return
        }
        
        const lastDevice = this.deviceStorage.getLastConnectedDevice()
        if (!lastDevice) {
            console.log('没有可重连的设备')
            return
        }
        
        // 检查设备是否已经连接（通过系统API）
        try {
            const connectedDevices = await this.getBluetoothDevices()
            const isAlreadyConnected = connectedDevices.some(device => 
                device.deviceId === lastDevice.deviceId && device.connected
            )
            
            if (isAlreadyConnected) {
                console.log(`设备 ${lastDevice.name} 已连接，更新连接状态`)
                this.connectedDeviceId = lastDevice.deviceId
                this.isConnected = true
                this.currentReconnectAttempts = 0
                this.onConnectionChange(true, lastDevice.deviceId)
                return
            }
        } catch (error) {
            console.warn('检查设备连接状态失败:', error)
        }
        
        console.log('尝试自动重连设备:', lastDevice.name, `(${lastDevice.deviceId})`)
        this.isReconnecting = true
        this.onReconnectStatusChange(true, this.currentReconnectAttempts)
        
        try {
            await this.connectDevice(lastDevice.deviceId)
            console.log(`自动重连成功: ${lastDevice.name}`)
            this.isReconnecting = false
            this.currentReconnectAttempts = 0 // 重置重连次数
            this.onReconnectStatusChange(false, 0)
        } catch (error) {
            console.error(`自动重连失败 ${lastDevice.name}:`, error)
            this.handleReconnectFailure()
        }
    }
    
    /**
     * 处理重连失败
     */
    handleReconnectFailure() {
        this.currentReconnectAttempts++
        
        if (this.currentReconnectAttempts < this.maxReconnectAttempts) {
            console.log(`重连失败，${this.reconnectInterval/1000}秒后重试 (${this.currentReconnectAttempts}/${this.maxReconnectAttempts})`)
            
            this.reconnectTimer = setTimeout(() => {
                this.attemptAutoReconnect()
            }, this.reconnectInterval)
        } else {
            console.log('达到最大重连次数，停止重连')
            this.isReconnecting = false
            this.currentReconnectAttempts = 0
            this.onReconnectStatusChange(false, -1) // -1 表示重连失败
        }
    }
    
    /**
     * 手动重连
     */
    async manualReconnect() {
        this.currentReconnectAttempts = 0
        await this.attemptAutoReconnect()
    }
    
    /**
     * 启动设备扫描监听（用于检测设备重新上线）
     */
    startDeviceDetectionScan() {
        if (this.deviceDetectionTimer) {
            return
        }
        
        console.log('启动设备检测扫描')
        this.deviceDetectionTimer = setInterval(async () => {
            // 只有在未连接且有绑定设备时才进行检测扫描
            if (!this.isConnected && !this.isReconnecting) {
                const boundDevices = this.deviceStorage.getBoundDevices()
                if (boundDevices.length > 0) {
                    try {
                        console.log('执行设备检测扫描，寻找已绑定设备...')
                        // 短时间扫描检测设备
                        await this.scanDevices(5000)
                    } catch (error) {
                        console.log('设备检测扫描失败:', error)
                    }
                }
            }
        }, 10000) // 每10秒检测一次，提高检测频率
    }
    
    /**
     * 停止设备检测扫描
     */
    stopDeviceDetectionScan() {
        if (this.deviceDetectionTimer) {
            clearInterval(this.deviceDetectionTimer)
            this.deviceDetectionTimer = null
            console.log('停止设备检测扫描')
        }
    }
    
    /**
     * 设置监听器
     */
    startListeners() {
        // 连接状态监听
        uni.onBLEConnectionStateChange((res) => {
            console.log('BLE连接状态变化:', res)
            
            if (res.deviceId === this.connectedDeviceId) {
                if (!res.connected && this.isConnected) {
                    console.log('设备意外断开连接')
                    this.resetConnectionState()
                    
                    // 启动自动重连
                    if (this.autoReconnect && !this.isReconnecting) {
                        setTimeout(() => {
                            this.attemptAutoReconnect()
                        }, 1000)
                    }
                }
            }
        })
        
        // 数据接收监听
        uni.onBLECharacteristicValueChange((res) => {
            if (res.deviceId === this.connectedDeviceId) {
                this.onDataReceived(res.value, res)
            }
        })
        
        // 设备发现监听
        uni.onBluetoothDeviceFound((res) => {
            const devices = res.devices || [res.device]
            devices.forEach(device => {
                this.upsertDevice(device)
                this.onDeviceFound(device)
                
                // 检查是否为绑定设备，如果是且当前未连接，则尝试自动重连
                if (!this.isConnected && !this.isReconnecting) {
                    const boundDevices = this.deviceStorage.getBoundDevices()
                    const isBoundDevice = boundDevices.some(bound => bound.deviceId === device.deviceId)
                    
                    if (isBoundDevice) {
                        const deviceName = device.name || device.deviceId
                        console.log(`检测到绑定设备重新上线: ${deviceName}`)
                        
                        // 检查是否为慢阻肺设备
                        const isCOPDDevice = this.isCOPDDevice(device)
                        if (isCOPDDevice) {
                            console.log(`检测到慢阻肺设备上线: ${deviceName}，准备自动重连`)
                        }
                        
                        // 延迟2秒后尝试重连，确保设备完全启动
                        setTimeout(() => {
                            if (!this.isConnected && !this.isReconnecting) {
                                console.log(`开始自动重连到设备: ${deviceName}`)
                                this.attemptAutoReconnect()
                            }
                        }, 2000)
                    }
                }
            })
        })
        
        // 蓝牙适配器状态监听
        uni.onBluetoothAdapterStateChange((res) => {
            console.log('蓝牙适配器状态变化:', res)
            if (!res.available && this.isConnected) {
                console.log('蓝牙适配器不可用，断开连接')
                this.resetConnectionState()
            }
        })
    }
    
    /**
     * 设备去重添加
     * @param {Object} device 设备信息
     */
    upsertDevice(device) {
        const index = this.devices.findIndex(d => d.deviceId === device.deviceId)
        if (index === -1) {
            this.devices.push(device)
        } else {
            this.devices[index] = { ...this.devices[index], ...device }
        }
    }
    
    /**
     * 获取绑定设备列表
     * @returns {Array}
     */
    getBoundDevices() {
        return this.deviceStorage.getBoundDevices()
    }
    
    /**
     * 获取连接状态信息
     * @returns {Object}
     */
    getConnectionStatus() {
        return {
            isConnected: this.isConnected,
            isReconnecting: this.isReconnecting,
            connectedDeviceId: this.connectedDeviceId,
            currentReconnectAttempts: this.currentReconnectAttempts,
            maxReconnectAttempts: this.maxReconnectAttempts,
            autoReconnect: this.autoReconnect,
            lastConnectedDevice: this.deviceStorage.getLastConnectedDevice()
        }
    }
    
    /**
     * 销毁管理器，清理资源
     */
    destroy() {
        this.stopScan()
        this.stopDeviceDetectionScan()
        
        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer)
            this.reconnectTimer = null
        }
        
        if (this.isConnected) {
            this.disconnect(true)
        }
        
        this.resetConnectionState()
    }
    
    /**
     * 判断是否为慢阻肺设备
     * @param {Object} device 设备信息
     * @returns {boolean} 是否为慢阻肺设备
     */
    isCOPDDevice(device) {
        if (!device) return false
        
        // 检查设备名称是否包含慢阻肺相关关键词
        const name = (device.name || '').toLowerCase()
        const copdKeywords = ['copd', '慢阻肺', '呼吸', 'respiratory', 'lung', 'breath']
        const hasCopdKeyword = copdKeywords.some(keyword => name.includes(keyword))
        
        // 检查设备ID是否符合IMEI格式（B开头+9-10位数字）
        const deviceId = device.deviceId || ''
        const imeiPattern = /^B\d{9,10}$/
        const hasImeiFormat = imeiPattern.test(deviceId)
        
        // 检查是否有特定的设备ID前缀
        const copdPrefixes = ['B', 'COPD', 'HXJ']
        const hasCopdPrefix = copdPrefixes.some(prefix => deviceId.startsWith(prefix))
        
        return hasCopdKeyword || hasImeiFormat || hasCopdPrefix
    }
}