// utils/DeviceStorage.js
/**
 * 蓝牙设备存储管理工具类
 * 负责管理绑定设备的本地存储、自动重连等功能
 */
export class DeviceStorage {
    constructor() {
        this.STORAGE_KEY = 'bluetooth_bound_devices'
        this.LAST_CONNECTED_KEY = 'bluetooth_last_connected'
        this.MAX_BOUND_DEVICES = 7 // 最大绑定设备数量
    }
    
    /**
     * 获取所有绑定的设备
     * @returns {Array} 绑定设备列表
     */
    getBoundDevices() {
        try {
            const devices = uni.getStorageSync(this.STORAGE_KEY)
            return Array.isArray(devices) ? devices : []
        } catch (error) {
            console.error('获取绑定设备失败:', error)
            return []
        }
    }
    
    /**
     * 绑定设备
     * @param {Object} device 设备信息
     * @param {string} device.deviceId 设备ID
     * @param {string} device.name 设备名称
     * @param {string} device.localName 本地名称
     * @param {number} device.RSSI 信号强度
     * @returns {boolean} 绑定是否成功
     */
    bindDevice(device) {
        try {
            if (!device || !device.deviceId) {
                throw new Error('设备信息不完整')
            }
            
            let boundDevices = this.getBoundDevices()
            
            // 检查设备是否已绑定
            const existingIndex = boundDevices.findIndex(d => d.deviceId === device.deviceId)
            
            const deviceInfo = {
                deviceId: device.deviceId,
                name: device.name || device.localName || '未知设备',
                localName: device.localName || '',
                RSSI: device.RSSI || 0,
                bindTime: Date.now(),
                lastConnected: Date.now()
            }
            
            if (existingIndex !== -1) {
                // 更新已存在的设备信息
                boundDevices[existingIndex] = { ...boundDevices[existingIndex], ...deviceInfo }
            } else {
                // 添加新设备
                boundDevices.unshift(deviceInfo)
                
                // 限制绑定设备数量
                if (boundDevices.length > this.MAX_BOUND_DEVICES) {
                    boundDevices = boundDevices.slice(0, this.MAX_BOUND_DEVICES)
                }
            }
            
            uni.setStorageSync(this.STORAGE_KEY, boundDevices)
            this.setLastConnectedDevice(device.deviceId)
            
            console.log('设备绑定成功:', deviceInfo.name)
            return true
        } catch (error) {
            console.error('绑定设备失败:', error)
            return false
        }
    }
    
    /**
     * 解绑设备
     * @param {string} deviceId 设备ID
     * @returns {boolean} 解绑是否成功
     */
    unbindDevice(deviceId) {
        try {
            if (!deviceId) return false
            
            let boundDevices = this.getBoundDevices()
            const originalLength = boundDevices.length
            
            boundDevices = boundDevices.filter(device => device.deviceId !== deviceId)
            
            if (boundDevices.length < originalLength) {
                uni.setStorageSync(this.STORAGE_KEY, boundDevices)
                
                // 如果解绑的是最后连接的设备，清除记录
                if (this.getLastConnectedDeviceId() === deviceId) {
                    this.clearLastConnectedDevice()
                }
                
                console.log('设备解绑成功:', deviceId)
                return true
            }
            
            return false
        } catch (error) {
            console.error('解绑设备失败:', error)
            return false
        }
    }
    
    /**
     * 检查设备是否已绑定
     * @param {string} deviceId 设备ID
     * @returns {boolean} 是否已绑定
     */
    isDeviceBound(deviceId) {
        if (!deviceId) return false
        
        const boundDevices = this.getBoundDevices()
        return boundDevices.some(device => device.deviceId === deviceId)
    }
    
    /**
     * 获取绑定的设备信息
     * @param {string} deviceId 设备ID
     * @returns {Object|null} 设备信息
     */
    getBoundDevice(deviceId) {
        if (!deviceId) return null
        
        const boundDevices = this.getBoundDevices()
        return boundDevices.find(device => device.deviceId === deviceId) || null
    }
    
    /**
     * 更新设备最后连接时间
     * @param {string} deviceId 设备ID
     */
    updateLastConnected(deviceId) {
        try {
            if (!deviceId) return
            
            const boundDevices = this.getBoundDevices()
            const deviceIndex = boundDevices.findIndex(d => d.deviceId === deviceId)
            
            if (deviceIndex !== -1) {
                boundDevices[deviceIndex].lastConnected = Date.now()
                uni.setStorageSync(this.STORAGE_KEY, boundDevices)
            }
            
            this.setLastConnectedDevice(deviceId)
        } catch (error) {
            console.error('更新设备连接时间失败:', error)
        }
    }
    
    /**
     * 设置最后连接的设备
     * @param {string} deviceId 设备ID
     */
    setLastConnectedDevice(deviceId) {
        try {
            if (deviceId) {
                uni.setStorageSync(this.LAST_CONNECTED_KEY, deviceId)
            }
        } catch (error) {
            console.error('设置最后连接设备失败:', error)
        }
    }
    
    /**
     * 获取最后连接的设备ID
     * @returns {string|null} 设备ID
     */
    getLastConnectedDeviceId() {
        try {
            return uni.getStorageSync(this.LAST_CONNECTED_KEY) || null
        } catch (error) {
            console.error('获取最后连接设备失败:', error)
            return null
        }
    }
    
    /**
     * 获取最后连接的设备信息
     * @returns {Object|null} 设备信息
     */
    getLastConnectedDevice() {
        const deviceId = this.getLastConnectedDeviceId()
        return deviceId ? this.getBoundDevice(deviceId) : null
    }
    
    /**
     * 清除最后连接的设备记录
     */
    clearLastConnectedDevice() {
        try {
            uni.removeStorageSync(this.LAST_CONNECTED_KEY)
        } catch (error) {
            console.error('清除最后连接设备记录失败:', error)
        }
    }
    
    /**
     * 清除所有绑定设备
     */
    clearAllBoundDevices() {
        try {
            uni.removeStorageSync(this.STORAGE_KEY)
            uni.removeStorageSync(this.LAST_CONNECTED_KEY)
            console.log('已清除所有绑定设备')
        } catch (error) {
            console.error('清除绑定设备失败:', error)
        }
    }
    
    /**
     * 对设备列表进行排序
     * 绑定设备排在前面，最后连接的设备排在最前面
     * @param {Array} devices 设备列表
     * @returns {Array} 排序后的设备列表
     */
    sortDeviceList(devices) {
        if (!Array.isArray(devices)) return []
        
        const boundDevices = this.getBoundDevices()
        const lastConnectedId = this.getLastConnectedDeviceId()
        
        return devices.sort((a, b) => {
            const aIsBound = this.isDeviceBound(a.deviceId)
            const bIsBound = this.isDeviceBound(b.deviceId)
            const aIsLast = a.deviceId === lastConnectedId
            const bIsLast = b.deviceId === lastConnectedId
            
            // 最后连接的设备排在最前面
            if (aIsLast && !bIsLast) return -1
            if (!aIsLast && bIsLast) return 1
            
            // 绑定设备排在未绑定设备前面
            if (aIsBound && !bIsBound) return -1
            if (!aIsBound && bIsBound) return 1
            
            // 如果都是绑定设备，按最后连接时间排序
            if (aIsBound && bIsBound) {
                const aDevice = this.getBoundDevice(a.deviceId)
                const bDevice = this.getBoundDevice(b.deviceId)
                const aTime = aDevice ? aDevice.lastConnected : 0
                const bTime = bDevice ? bDevice.lastConnected : 0
                return bTime - aTime
            }
            
            // 按信号强度排序
            return (b.RSSI || -100) - (a.RSSI || -100)
        })
    }
    
    /**
     * 为设备列表添加绑定状态标记
     * @param {Array} devices 设备列表
     * @returns {Array} 带有绑定状态的设备列表
     */
    markDeviceBindStatus(devices) {
        if (!Array.isArray(devices)) return []
        
        const lastConnectedId = this.getLastConnectedDeviceId()
        
        return devices.map(device => ({
            ...device,
            isBound: this.isDeviceBound(device.deviceId),
            isLastConnected: device.deviceId === lastConnectedId,
            boundInfo: this.getBoundDevice(device.deviceId)
        }))
    }
    
    /**
     * 获取统计信息
     * @returns {Object} 统计信息
     */
    getStatistics() {
        const boundDevices = this.getBoundDevices()
        const lastConnected = this.getLastConnectedDevice()
        
        return {
            totalBoundDevices: boundDevices.length,
            maxBoundDevices: this.MAX_BOUND_DEVICES,
            hasLastConnected: !!lastConnected,
            lastConnectedDevice: lastConnected,
            oldestBoundDevice: boundDevices.length > 0 ? boundDevices[boundDevices.length - 1] : null,
            newestBoundDevice: boundDevices.length > 0 ? boundDevices[0] : null
        }
    }
}

// 创建单例实例
export const deviceStorage = new DeviceStorage()