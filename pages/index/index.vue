<template>
	<view class="container">
		<!-- 标题区域 -->
		<view class="header">
			<image class="logo" src="/static/logo.png"></image>
			<text class="title">慢阻肺蓝牙监测</text>
			<text class="subtitle">COPD Bluetooth Monitor</text>
		</view>
		
		<!-- 蓝牙状态区域 -->
		<view class="bluetooth-status">
			<view class="status-card" :class="{'connected': isConnected, 'disconnected': !isConnected}">
				<view class="status-icon">
					<text class="iconfont" :class="isConnected ? 'icon-bluetooth-connected' : 'icon-bluetooth-off'"></text>
				</view>
				<view class="status-info">
					<text class="status-title">{{ isConnected ? '已连接' : '未连接' }}</text>
					<text class="status-device">{{ connectedDevice || '无设备' }}</text>
				</view>
			</view>
		</view>
		
		<!-- 操作按钮区域 -->
		<view class="action-buttons">
			<view class="button-row">
				<button class="btn btn-primary" @click="scanDevices" :disabled="isScanning || !isBluetoothSupported">
					{{ isScanning ? '扫描中...' : '扫描设备' }}
				</button>
				<button class="btn btn-danger" @click="disconnectDevice" v-if="isConnected" :disabled="!isConnected">
					断开连接
				</button>
			</view>
			<view class="button-row">
				<button class="btn btn-info" @click="goToBluetoothData">
					查看蓝牙数据
				</button>
			</view>
			<view class="env-warning" v-if="!isBluetoothSupported">
				<text>当前为网页预览，蓝牙扫描需在App端运行（Android/iOS）。</text>
			</view>
		</view>
		
		<!-- 设备列表 -->
		<view class="device-list" v-if="sortedDevices.length > 0">
			<view class="list-header">
				<text class="list-title">发现设备 ({{ sortedDevices.length }})</text>
			</view>
			
			<scroll-view class="device-scroll enhanced" scroll-y>
				<view class="device-item" 
					  v-for="(device, index) in sortedDevices" 
					  :key="index"
					  @click="connectDevice(device)">
						<view class="device-info">
							<text class="device-name">{{ device.name || '未知设备' }}</text>
							<view class="tags">
								<text class="badge badge-copd" v-if="matchesDeviceName(device.name)">🏥 呼吸家</text>
								<text class="badge badge-connectable" v-if="device.advertisData || device.RSSI || device.deviceId">可连接</text>
							</view>
							<text class="device-id">{{ device.deviceId }}</text>
						</view>
						<view class="device-signal">
							<text class="signal-text">{{ device.RSSI }} dBm</text>
							<view class="signal-bars">
								<view class="bar" :class="{'active': getSignalLevel(device.RSSI) >= 1}"></view>
								<view class="bar" :class="{'active': getSignalLevel(device.RSSI) >= 2}"></view>
								<view class="bar" :class="{'active': getSignalLevel(device.RSSI) >= 3}"></view>
								<view class="bar" :class="{'active': getSignalLevel(device.RSSI) >= 4}"></view>
							</view>
						</view>
						<view class="connect-status" v-if="device.deviceId === connectedDeviceId">
							<text class="connected-text">已连接</text>
						</view>
					</view>
			</scroll-view>
		</view>
		
		<!-- 数据展示区域 -->
		<view class="data-display" v-if="latestData">
			<!-- 最新数据卡片 -->
			<view class="data-card">
				<view class="card-header">
					<text class="card-title">最新数据</text>
					<view class="status-indicator" :class="{ fresh: isDataFresh }">
						<text class="status-text">{{ dataStatusText }}</text>
					</view>
				</view>
				
				<!-- 呼吸家协议数据展示 -->
				<view v-if="latestData.lungFunction" class="protocol-data">
					<!-- 患者信息 -->
					<view class="patient-info" v-if="latestData.patientInfo">
						<text class="section-title">患者信息</text>
						<view class="info-grid">
							<view class="info-item">
								<text class="info-label">性别</text>
								<text class="info-value">{{ latestData.patientInfo.gender }}</text>
							</view>
							<view class="info-item">
								<text class="info-label">年龄</text>
								<text class="info-value">{{ latestData.patientInfo.age }}岁</text>
							</view>
							<view class="info-item">
								<text class="info-label">身高</text>
								<text class="info-value">{{ latestData.patientInfo.height }}cm</text>
							</view>
							<view class="info-item">
								<text class="info-label">体重</text>
								<text class="info-value">{{ latestData.patientInfo.weight }}kg</text>
							</view>
						</view>
					</view>
					
					<!-- 主要肺功能指标 -->
					<view class="lung-function">
						<text class="section-title">肺功能指标</text>
						<view class="data-grid">
							<view class="data-item primary">
								<text class="data-label">峰流速值 (PEF)</text>
								<text class="data-value">{{ latestData.lungFunction.pef }}</text>
								<text class="data-unit">L/min</text>
							</view>
							
							<view class="data-item primary">
								<text class="data-label">用力呼气第一秒流量 (FEV1)</text>
								<text class="data-value">{{ latestData.lungFunction.fev1 }}</text>
								<text class="data-unit">L</text>
							</view>
							
							<view class="data-item primary">
								<text class="data-label">用力呼气流量 (FVC)</text>
								<text class="data-value">{{ latestData.lungFunction.fvc }}</text>
								<text class="data-unit">L</text>
							</view>
							
							<view class="data-item" v-if="latestData.derived?.fev1_fvc_ratio">
								<text class="data-label">FEV1/FVC比值</text>
								<text class="data-value">{{ latestData.derived.fev1_fvc_ratio }}</text>
								<text class="data-unit">%</text>
							</view>
						</view>
					</view>
					
					<!-- 详细呼气流速指标 -->
					<view class="detailed-metrics">
						<text class="section-title">详细指标</text>
						<view class="data-grid">
							<view class="data-item">
								<text class="data-label">75%肺活量呼气流速 (MEF75)</text>
								<text class="data-value">{{ latestData.lungFunction.mef75 }}</text>
								<text class="data-unit">L/s</text>
							</view>
							
							<view class="data-item">
								<text class="data-label">50%肺活量呼气流速 (MEF50)</text>
								<text class="data-value">{{ latestData.lungFunction.mef50 }}</text>
								<text class="data-unit">L/s</text>
							</view>
							
							<view class="data-item">
								<text class="data-label">25%肺活量呼气流速 (MEF25)</text>
								<text class="data-value">{{ latestData.lungFunction.mef25 }}</text>
								<text class="data-unit">L/s</text>
							</view>
							
							<view class="data-item">
								<text class="data-label">平均呼气流速 (MMEF)</text>
								<text class="data-value">{{ latestData.lungFunction.mmef }}</text>
								<text class="data-unit">L/s</text>
							</view>
							
							<view class="data-item" v-if="latestData.derived?.breathRate">
								<text class="data-label">估算呼吸频率</text>
								<text class="data-value">{{ latestData.derived.breathRate }}</text>
								<text class="data-unit">次/分</text>
							</view>
						</view>
					</view>
					
					<!-- 设备信息 -->
					<view class="device-info" v-if="latestData.deviceInfo">
						<text class="section-title">设备信息</text>
						<view class="info-grid">
							<view class="info-item">
								<text class="info-label">设备IMEI</text>
								<text class="info-value">{{ latestData.deviceInfo.imei }}</text>
							</view>
							<view class="info-item">
								<text class="info-label">协议版本</text>
								<text class="info-value">{{ latestData.deviceInfo.protocolVersion }}</text>
							</view>
							<view class="info-item" v-if="latestData.deviceInfo.dataTime">
								<text class="info-label">数据时间</text>
								<text class="info-value">{{ latestData.deviceInfo.dataTime }}</text>
							</view>
							<view class="info-item" v-if="latestData.deviceInfo.totalDataCount">
								<text class="info-label">数据总量</text>
								<text class="info-value">{{ latestData.deviceInfo.totalDataCount }}条</text>
							</view>
						</view>
					</view>
				</view>
				
				<!-- 二进制格式数据展示（兼容模式） -->
				<view v-else class="binary-data">
					<view class="data-grid">
						<view class="data-item">
							<text class="data-label">呼吸频率</text>
							<text class="data-value">{{ latestData.breathRate || 0 }}</text>
							<text class="data-unit">次/分</text>
						</view>
						
						<view class="data-item">
							<text class="data-label">血氧饱和度</text>
							<text class="data-value">{{ latestData.oxygenSat || 0 }}</text>
							<text class="data-unit">%</text>
						</view>
						
						<view class="data-item">
							<text class="data-label">心率</text>
							<text class="data-value">{{ latestData.heartRate || 0 }}</text>
							<text class="data-unit">次/分</text>
						</view>
						
						<view class="data-item">
							<text class="data-label">体温</text>
							<text class="data-value">{{ latestData.temperature || 0 }}</text>
							<text class="data-unit">°C</text>
						</view>
					</view>
				</view>
			</view>
		</view>


	</view>
</template>

<script>
export default {
	data() {
		return {
			isConnected: false,
			isScanning: false,
			connectedDevice: '',
			connectedDeviceId: '',
			// 新增：记录服务与特征ID，便于数据交互
			connectedServiceId: '',
			notifyCharacteristicId: '',
			writeCharacteristicId: '',
			devices: [],
			latestData: null,
			dataTimer: null,
			// 新增：环境与调试
			isBluetoothSupported: true,
			scanPollTimer: null,
			debugLogs: []
		}
	},
	
	onLoad() {
		// 创建全局调试函数，确保在任何上下文中都能正常工作
		const self = this
		const g = (typeof globalThis !== 'undefined') ? globalThis : (typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : {}))
		g.safeAppendDebug = (type, payload) => {
			try {
				if (self && typeof self.appendDebug === 'function') {
					self.appendDebug(type, payload)
				} else if (self && self.debugLogs && Array.isArray(self.debugLogs)) {
					const line = `${new Date().toLocaleTimeString()} ${type}: ${JSON.stringify(payload).slice(0, 300)}`
					self.debugLogs.unshift(line)
					if (self.debugLogs.length > 100) self.debugLogs.pop()
				} else {
					console.log(`[DEBUG] ${new Date().toLocaleTimeString()} ${type}:`, payload)
				}
			} catch (e) {
				console.log(`[DEBUG] ${new Date().toLocaleTimeString()} ${type}:`, payload)
			}
		}
		
		// 兜底：确保safeAppendDebug存在，避免异步回调中出现未定义
		if (typeof this.safeAppendDebug !== 'function') {
			this.safeAppendDebug = ((typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : {}))).safeAppendDebug
		}
		// 提前注册蓝牙监听器，避免未注册导致的通知丢失
		if (typeof this.startBluetoothListeners === 'function') {
			this.startBluetoothListeners()
		}
		// App 端初始化蓝牙（H5 跳过）
		if (typeof plus !== 'undefined' && typeof this.initBluetooth === 'function') {
			this.initBluetooth()
		}
	},
	
	onUnload() {
		this.stopDataTimer()
		if (this.scanPollTimer) { clearInterval(this.scanPollTimer); this.scanPollTimer = null }
		if (this.isConnected) {
			this.disconnectDevice()
		}
	},
	
	computed: {
		// 呼吸家设备优先排序，其次按信号强度与最近出现时间
		sortedDevices() {
				return (this.devices || []).slice().sort((a, b) => {
					const aIs = this.matchesDeviceName(a.name)
					const bIs = this.matchesDeviceName(b.name)
					if (aIs !== bIs) return bIs - aIs
					// 避免变量提升/TDZ问题，直接计算差值排序
					const rssiDiff = (typeof b.RSSI === 'number' ? b.RSSI : -100) - (typeof a.RSSI === 'number' ? a.RSSI : -100)
					if (rssiDiff !== 0) return rssiDiff
					const at = a.lastSeen || 0
					const bt = b.lastSeen || 0
					return bt - at
				})
			},
		isDataFresh() {
			if (!this.latestData) return false
			return Date.now() - this.latestData.timestamp < 15000
		},
		dataStatusText() {
			return this.isDataFresh ? '数据已更新' : '数据较旧'
		}
	},
	
	methods: {
		/**
		 * 初始化蓝牙适配器
		 */
		initBluetooth() {
			// H5预览下不支持蓝牙扫描，提示用户使用App端运行
			if (typeof plus === 'undefined') {
				this.isBluetoothSupported = false
				uni.showToast({ title: '请在App端进行蓝牙扫描', icon: 'none' })
				return
			}
			uni.openBluetoothAdapter({
				success: (res) => {
					console.log('蓝牙适配器初始化成功')
					this.isBluetoothSupported = true
					this.startBluetoothListeners()
				},
				fail: (err) => {
					console.error('蓝牙适配器初始化失败:', err)
					this.isBluetoothSupported = false
					uni.showToast({
						title: '蓝牙初始化失败',
						icon: 'none'
					})
				}
			})
		},
		
		/**
		 * 设置蓝牙监听器
		 */
		startBluetoothListeners() {
			const self = this
			// 监听蓝牙适配器状态变化
			uni.onBluetoothAdapterStateChange((res) => {
				if (!res.available) {
					uni.showToast({
						title: '蓝牙不可用',
						icon: 'none'
					})
					self.isConnected = false
				}
			})
			
			// 监听蓝牙连接状态变化
			uni.onBLEConnectionStateChange((res) => {
				if (!res.connected) {
					self.isConnected = false
					self.connectedDevice = ''
					self.connectedDeviceId = ''
					self.stopDataTimer()
					uni.showToast({
						title: '设备已断开',
						icon: 'none'
					})
					// 同步断开状态到全局
					self.syncToGlobalData()
				}
			})
			
			// 监听特征值变化
			uni.onBLECharacteristicValueChange((res) => {
				try {
					const hex = self.toHex(res.value, 64)
					let str = ''
					try { 
						// 使用兼容的字符串转换方法
						str = self.arrayBufferToString(res.value)
					} catch (e) { 
						str = '[无法解码为UTF-8]' 
					}
					
					// 增强的控制台输出，同时显示 hex 和字符串
					console.log(`[Notify] service=${res.serviceId} char=${res.characteristicId} len=${res.value ? res.value.byteLength : 0} hex=${hex} str=${str}`)
					
					// 使用安全的全局函数调用，避免 global 未定义错误
					const g = (typeof globalThis !== 'undefined') ? globalThis : (typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : {}))
					if (g && typeof g.safeAppendDebug === 'function') {
						g.safeAppendDebug('notify', { serviceId: res.serviceId, characteristicId: res.characteristicId, len: res.value ? res.value.byteLength : 0, hex, str })
					} else if (self && typeof self.safeAppendDebug === 'function') {
						self.safeAppendDebug('notify', { serviceId: res.serviceId, characteristicId: res.characteristicId, len: res.value ? res.value.byteLength : 0, hex, str })
					}
					
					if (self && typeof self.parseBluetoothData === 'function') {
						self.parseBluetoothData(res.value)
					}
				} catch (e) {
					console.log(`${new Date().toLocaleTimeString()} notify error:`, e.message)
				}
			})
		},
		
		/**
		 * 设备upsert：解析名称并合并到列表
		 */
		upsertDevice(raw) {
			const nameFromAdv = this.decodeAdvertisData(raw.advertisData)
			const displayName = raw.name || raw.localName || nameFromAdv || '未知设备'
			const isCOPD = this.matchesDeviceName(displayName)
			const device = { ...raw, name: displayName, isCOPD, lastSeen: Date.now() }
			const idx = this.devices.findIndex(d => d.deviceId === device.deviceId)
			if (idx === -1) { this.devices.push(device) } else { this.devices.splice(idx, 1, device) }
		},

		appendDebug(type, payload) {
			try {
				const line = `${new Date().toLocaleTimeString()} ${type}: ${JSON.stringify(payload).slice(0, 300)}`
				this.debugLogs.unshift(line)
				if (this.debugLogs.length > 100) this.debugLogs.pop()
			} catch(e) {}
		},

		/**
		 * 同步数据到全局状态
		 */
		syncToGlobalData() {
			try {
				const app = getApp()
				if (app && app.globalData) {
					app.globalData.isConnected = this.isConnected
					app.globalData.connectedDevice = this.connectedDevice
					app.globalData.connectedDeviceId = this.connectedDeviceId
					app.globalData.latestData = this.latestData
					app.globalData.debugLogs = this.debugLogs
					app.globalData.deviceInfo = {
						name: this.connectedDevice,
						id: this.connectedDeviceId,
						lastUpdate: Date.now()
					}
					
					// 添加控制台日志便于调试
					console.log(`${new Date().toLocaleTimeString()} 数据同步到全局:`, {
						isConnected: this.isConnected,
						device: this.connectedDevice,
						hasData: !!this.latestData,
						dataType: this.latestData?.type || 'none'
					})
				}
			} catch (e) {
				console.error('同步全局数据失败:', e)
			}
		},

		/**
		 * 安全追加调试日志：在任意上下文中可靠写入日志
		 * 参数: type - 事件类型; payload - 序列化内容
		 */
		safeAppendDebug(type, payload) {
			try {
				// 优先使用 appendDebug 方法
				if (this && typeof this.appendDebug === 'function') {
					this.appendDebug(type, payload)
					return
				}
				
				// 回退到直接操作 debugLogs
				const line = `${new Date().toLocaleTimeString()} ${type}: ${JSON.stringify(payload).slice(0, 300)}`
				if (this && this.debugLogs && Array.isArray(this.debugLogs)) {
					this.debugLogs.unshift(line)
					if (this.debugLogs.length > 100) this.debugLogs.pop()
				} else {
					// 最终回退到控制台输出
					console.log(`[DEBUG] ${line}`)
				}
			} catch (e) {
				// 异常情况下直接输出到控制台
				console.log(`[DEBUG] ${new Date().toLocaleTimeString()} ${type}:`, payload)
			}
		},

		/**
		 * ArrayBuffer转十六进制字符串（限长）
		 * 参数: buffer - 原始数据; maxLen - 最大字节数
		 */
		toHex(buffer, maxLen = 256) {
			try {
				if (!buffer) return ''
				const bytes = new Uint8Array(buffer)
				const len = Math.min(bytes.length, maxLen)
				let hex = ''
				for (let i = 0; i < len; i++) {
					const h = bytes[i].toString(16).padStart(2, '0')
					hex += h + (i < len - 1 ? ' ' : '')
				}
				if (bytes.length > maxLen) hex += ` …(+${bytes.length - maxLen}B)`
				return hex
			} catch (e) { return '' }
		},
		
		/**
		 * 检查定位服务
		 */
		checkLocationEnabled() {
			return new Promise((resolve) => {
				uni.getLocation({
					type: 'wgs84',
					success: () => resolve(true),
					fail: (err) => {
						console.warn('定位不可用或未开启:', err)
						resolve(false)
					}
				})
			})
		},
		
		/**
		 * 请求必要权限（Android 12+ 蓝牙与定位）
		 */
		async requestPermissions() {
			const sys = uni.getSystemInfoSync()
			const isAndroid = sys.platform === 'android'
			const self = this // 保存 this 引用，避免异步回调中丢失上下文
			
			if (typeof plus !== 'undefined' && isAndroid) {
				try {
					const m = (sys.system || '').match(/Android\s+(\d+)/i)
					const major = m ? parseInt(m[1], 10) : 0
					const perms = ['android.permission.ACCESS_FINE_LOCATION']
					if (major >= 12) {
						perms.push('android.permission.BLUETOOTH_SCAN', 'android.permission.BLUETOOTH_CONNECT')
					}
					await new Promise((resolve) => {
						plus.android.requestPermissions(
							perms,
							(e) => {
								// 使用 self 引用避免 this 上下文丢失
								if (self && typeof self.safeAppendDebug === 'function') {
									self.safeAppendDebug('perm:result', { granted: e.granted, denied: e.denied, askAgain: e.askAgain })
								} else {
									console.log('权限结果:', { granted: e.granted, denied: e.denied, askAgain: e.askAgain })
								}
								if (e.denied && e.denied.length) {
									uni.showModal({ title: '权限不足', content: '蓝牙/定位权限未授予，扫描可能失败。请在系统设置中授予权限。', showCancel: false })
								}
								resolve(true)
							},
							(err) => {
								// 使用 self 引用避免 this 上下文丢失
								if (self && typeof self.safeAppendDebug === 'function') {
									self.safeAppendDebug('perm:error', err)
								} else {
									console.log('权限错误:', err)
								}
								resolve(false)
							}
						)
					})
				} catch (e) {
					// 使用 self 引用避免 this 上下文丢失
					if (self && typeof self.safeAppendDebug === 'function') {
						self.safeAppendDebug('perm:exception', e)
					} else {
						console.log('权限异常:', e)
					}
				}
			} else {
				try {
					await new Promise((resolve) => {
						uni.getLocation({ type: 'wgs84', success: () => resolve(true), fail: () => resolve(false) })
					})
				} catch (e) {}
			}
		},
		
		/**
		 * 确保蓝牙适配器已初始化
		 * 返回: Promise<boolean> - 是否已准备好
		 */
		async ensureAdapterReady() {
			try {
				// H5 环境直接返回 false（要求在 App 端运行）
				if (typeof plus === 'undefined') {
					return false
				}
				// 查询适配器状态
				const state = await new Promise((resolve) => {
					uni.getBluetoothAdapterState({
						success: resolve,
						fail: () => resolve({ available: false })
					})
				})
				if (state && state.available) {
					return true
				}
				// 未初始化则尝试打开适配器
				const opened = await new Promise((resolve) => {
					uni.openBluetoothAdapter({
						success: () => resolve(true),
						fail: (err) => {
							// 10001: 蓝牙未开启
							if (err && (err.code === 10001 || /Bluetooth adapter not available/i.test(err.errMsg || ''))) {
								uni.showToast({ title: '请先打开系统蓝牙', icon: 'none' })
							}
							resolve(false)
						}
					})
				})
				return opened
			} catch (e) {
				this.safeAppendDebug('adapter:error', e)
				return false
			}
		},
		/**
		 * 扫描蓝牙设备（加入定位检查与错误提示）
		 */
		async scanDevices() {
			if (!this.isBluetoothSupported) {
				uni.showModal({ title: '环境不支持', content: '当前为网页预览或不支持的平台，请在App端（Android/iOS）运行进行蓝牙扫描。', showCancel: false })
				return
			}
			if (this.isScanning) return
			const locationEnabled = await this.checkLocationEnabled()
			if (!locationEnabled) {
				uni.showModal({ title: '需要开启定位', content: '扫描蓝牙设备需要开启系统定位服务，请前往设置打开定位。', showCancel: false })
				return
			}
			await this.requestPermissions()
			// 新增：在扫描前确保蓝牙适配器已初始化
			const ready = await this.ensureAdapterReady()
			if (!ready) {
				this.safeAppendDebug('scan:adapter-not-ready', { code: 10000, msg: 'Bluetooth adapter not initialized' })
				uni.showToast({ title: '蓝牙未初始化', icon: 'none' })
				return
			}
			
			const self = this // 保存 this 引用，避免异步回调中丢失上下文
			this.isScanning = true
			this.devices = []
			this.safeAppendDebug('scan:start', {})
			
			uni.startBluetoothDevicesDiscovery({
				allowDuplicatesKey: false,
				success: () => {
					uni.showToast({ title: '开始扫描设备', icon: 'none' })
					setTimeout(() => { self.stopScan() }, 10000)
					// 设备发现监听
					uni.onBluetoothDeviceFound((res) => {
						const list = res.devices || (res.device ? [res.device] : [])
						// 使用安全的全局函数调用，避免 global 未定义错误
						const g = (typeof globalThis !== 'undefined') ? globalThis : (typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : {}))
						if (g && typeof g.safeAppendDebug === 'function') {
							g.safeAppendDebug('onBluetoothDeviceFound', list)
						} else if (self && typeof self.safeAppendDebug === 'function') {
							self.safeAppendDebug('onBluetoothDeviceFound', list)
						} else {
							console.log('发现设备:', list)
						}
						list.forEach(raw => self.upsertDevice(raw))
					})
					// 轮询已发现设备列表（防止某些机型事件遗漏）
					self.scanPollTimer = setInterval(() => {
						uni.getBluetoothDevices({
							success: (res) => {
								// 使用安全的全局函数调用，避免 global 未定义错误
								const g = (typeof globalThis !== 'undefined') ? globalThis : (typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : {}))
								if (g && typeof g.safeAppendDebug === 'function') {
									g.safeAppendDebug('getBluetoothDevices', res.devices)
								} else if (self && typeof self.safeAppendDebug === 'function') {
									self.safeAppendDebug('getBluetoothDevices', res.devices)
								} else {
									console.log('轮询设备:', res.devices)
								}
								(res.devices || []).forEach(d => self.upsertDevice(d))
							}
						})
					}, 1500)
				},
				fail: (err) => {
					console.error('扫描失败:', err)
					self.safeAppendDebug('scan:error', err)
					if (err && (err.code === 10016 || (err.errMsg && /Location services are turned off/i.test(err.errMsg)))) {
						uni.showModal({
							title: '需要开启定位',
							content: '扫描蓝牙设备需要开启系统定位服务。是否前往设置打开定位？',
							confirmText: '去设置',
							success: (res) => { if (res.confirm) { self.openLocationSettings() } }
						})
					} else {
						uni.showToast({ title: '扫描失败', icon: 'none' })
					}
					self.isScanning = false
				}
			})
		},
		
		/**
		 * 打开系统定位设置（App-Plus Android）
		 */
		openLocationSettings() {
			try {
				if (typeof plus !== 'undefined' && uni.getSystemInfoSync().platform === 'android') {
					const Intent = plus.android.importClass('android.content.Intent')
					const Settings = plus.android.importClass('android.provider.Settings')
					const main = plus.android.runtimeMainActivity()
					const intent = new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS)
					main.startActivity(intent)
				} else {
					// 其他平台给出说明
					uni.showToast({ title: '请在系统设置中开启定位', icon: 'none' })
				}
			} catch (e) {
				uni.showToast({ title: '无法打开设置，请手动开启定位', icon: 'none' })
			}
		},
		


		
		/**
		 * 停止扫描
		 */
		stopScan() {
			uni.stopBluetoothDevicesDiscovery({
				success: () => {
					this.isScanning = false
					if (this.scanPollTimer) { clearInterval(this.scanPollTimer); this.scanPollTimer = null }
					uni.showToast({ title: '扫描完成', icon: 'none' })
					if (!this.devices || this.devices.length === 0) {
						uni.showModal({
							title: '未发现设备',
							content: '请确认设备已开机并靠近手机。若为呼吸家设备，请按照手册开启蓝牙与定位后再试。',
							showCancel: false
						})
					}
				}
			})
		},
		
		/**
		 * 连接蓝牙设备
		 */
		connectDevice(device) {
			if (this.isConnected) {
				uni.showToast({
					title: '请先断开当前设备',
					icon: 'none'
				})
				return
			}
			
			uni.showLoading({
				title: '连接中...'
			})
			
			uni.createBLEConnection({
				deviceId: device.deviceId,
				success: () => {
					console.log('设备连接成功')
					this.connectedDeviceId = device.deviceId
					this.connectedDevice = device.name
					this.isConnected = true
					
					// 获取设备服务
					this.getDeviceServices(device.deviceId)
					
					// 同步连接状态到全局
					this.syncToGlobalData()
				},
				fail: (err) => {
					console.error('连接失败:', err)
					uni.showToast({
						title: '连接失败',
						icon: 'none'
					})
				},
				complete: () => {
					uni.hideLoading()
				}
			})
		},
		
		/**
		 * 获取设备服务
		 */
		getDeviceServices(deviceId) {
			setTimeout(() => {
				uni.getBLEDeviceServices({
					deviceId: deviceId,
					success: (res) => {
						console.log('设备服务:', res.services)
						console.log('服务总数:', res.services.length)
						
						// 详细打印每个服务的信息
						res.services.forEach((service, index) => {
							console.log(`服务${index}: UUID=${service.uuid}, isPrimary=${service.isPrimary}`)
						})
						
						// 查找数据通信服务，优先级顺序：
						// 1. 包含 FFF0 的服务（呼吸家常用）
						// 2. 非标准服务（排除 1800, 1801 等通用服务）
						// 3. 主服务（isPrimary=true）
						let targetService = res.services.find(s => this.uuidContains(s.uuid, 'FFF0'))
						
						if (!targetService) {
							// 查找非标准服务（排除通用的设备信息服务）
							targetService = res.services.find(s => 
								!s.uuid.includes('00001800') && 
								!s.uuid.includes('00001801') && 
								!s.uuid.includes('0000180A') &&
								!s.uuid.includes('0000180F')
							)
						}
						
						if (!targetService) {
							// 查找主服务
							targetService = res.services.find(s => s.isPrimary)
						}
						
						if (!targetService && res.services.length > 0) {
							// 最后回退到第一个服务
							targetService = res.services[0]
						}
						
						if (targetService) {
							console.log('选择的服务:', targetService.uuid)
							this.connectedServiceId = targetService.uuid
							this.getDeviceCharacteristics(deviceId, targetService.uuid)
						} else {
							console.error('未找到任何可用服务')
							uni.showToast({ title: '设备服务不可用', icon: 'none' })
						}
					},
					fail: (err) => {
						console.error('获取设备服务失败:', err)
						uni.showToast({ title: '获取服务失败', icon: 'none' })
					}
				})
			}, 1000)
		},
		
		/**
		 * 获取设备特征值
		 */
		getDeviceCharacteristics(deviceId, serviceId) {
			uni.getBLEDeviceCharacteristics({
				deviceId: deviceId,
				serviceId: serviceId,
				success: (res) => {
					console.log('设备特征值:', res.characteristics)
					console.log('服务ID:', serviceId)
					console.log('特征总数:', res.characteristics.length)
					
					// 详细打印每个特征值的属性
					res.characteristics.forEach((char, index) => {
						console.log(`特征${index}: UUID=${char.uuid}, properties=`, char.properties)
					})
					
					// 查找通知特征，优先级顺序：
					// 1. 包含 FFF1 的特征（呼吸家数据通知特征）
					// 2. 任何支持 notify 或 indicate 的特征
					let notifyChar = res.characteristics.find(c => this.uuidContains(c.uuid, 'FFF1'))
					if (!notifyChar) {
						notifyChar = res.characteristics.find(c => c.properties && (c.properties.notify || c.properties.indicate))
					}
					
					if (notifyChar && notifyChar.properties && (notifyChar.properties.notify || notifyChar.properties.indicate)) {
						this.notifyCharacteristicId = notifyChar.uuid
						console.log('选择通知特征:', notifyChar.uuid)
						this.enableNotification(deviceId, serviceId, notifyChar.uuid)
					} else {
						console.warn('当前服务未找到可通知特征，尝试其他服务')
						// 如果当前服务没有通知特征，尝试获取其他服务
						this.tryOtherServices(deviceId)
					}
					
					// 查找写入特征，优先级顺序：
					// 1. 包含 FFF2 的特征（呼吸家写入特征）
					// 2. 任何支持 write 或 writeNoResponse 的特征
					let writeChar = res.characteristics.find(c => this.uuidContains(c.uuid, 'FFF2'))
					if (!writeChar) {
						writeChar = res.characteristics.find(c => c.properties && (c.properties.write || c.properties.writeNoResponse))
					}
					
					if (writeChar) {
						this.writeCharacteristicId = writeChar.uuid
						console.log('选择写入特征:', writeChar.uuid)
					} else {
						console.warn('未找到可写入特征')
					}
				},
				fail: (err) => {
					console.error('获取特征值失败:', err)
					// 如果获取特征失败，尝试其他服务
					this.tryOtherServices(deviceId)
				}
			})
		},
		
		/**
		 * 尝试其他服务（当前服务无可用特征时）
		 */
		tryOtherServices(deviceId) {
			console.log('尝试获取其他服务的特征')
			uni.getBLEDeviceServices({
				deviceId: deviceId,
				success: (res) => {
					// 找到除当前服务外的其他服务
					const otherServices = res.services.filter(s => s.uuid !== this.connectedServiceId)
					if (otherServices.length > 0) {
						console.log('尝试服务:', otherServices[0].uuid)
						this.connectedServiceId = otherServices[0].uuid
						this.getDeviceCharacteristics(deviceId, otherServices[0].uuid)
					} else {
						console.error('所有服务都已尝试，未找到可用的通知特征')
						uni.showToast({ title: '设备不支持数据通信', icon: 'none' })
					}
				}
			})
		},
		
		/**
		 * 启用特征值通知
		 */
		enableNotification(deviceId, serviceId, characteristicId) {
			console.log(`尝试启用通知: deviceId=${deviceId}, serviceId=${serviceId}, characteristicId=${characteristicId}`)
			
			uni.notifyBLECharacteristicValueChange({
				deviceId: deviceId,
				serviceId: serviceId,
				characteristicId: characteristicId,
				state: true,
				success: () => {
					console.log('启用通知成功')
					uni.showToast({
						title: '设备连接成功',
						icon: 'success'
					})
				},
				fail: (err) => {
					console.error('启用通知失败:', err)
					uni.showToast({
						title: '启用通知失败',
						icon: 'none'
					})
				}
			})
		},
		
		// 解析广播数据中的本地名称
		decodeAdvertisData(arrayBuffer) {
			try {
				if (!arrayBuffer) return ''
				const data = new Uint8Array(arrayBuffer)
				let i = 0
				while (i < data.length) {
					const len = data[i]
					if (!len) break
					const type = data[i + 1]
					if (type === 0x09 || type === 0x08) {
						const nameBytes = data.slice(i + 2, i + 1 + len)
						return new TextDecoder('utf-8').decode(nameBytes)
					}
					i += len + 1
				}
				return new TextDecoder('utf-8').decode(data)
			} catch (e) { return '' }
		},
		// 名称匹配呼吸家设备（供后续使用）
		matchesDeviceName(name) {
			const patterns = [/COPD/i, /HXJ/i, /HUXI/i, /DB[_-]?SK/i, /\bB1\b/i, /Smart.?Peak.?Flow/i, /SPIRO/i]
			return patterns.some(p => p.test(name || ''))
		},
		// UUID包含短UUID（兼容128位形式）
		uuidContains(uuid, short) {
			if (!uuid || !short) return false
			const u = String(uuid).toLowerCase()
			const s = String(short).toLowerCase()
			return u.includes(s)
		},
		
		/**
		 * 兼容的 ArrayBuffer 转字符串方法
		 */
		arrayBufferToString(buffer) {
			try {
				// 优先使用 TextDecoder（现代浏览器和 App）
				if (typeof TextDecoder !== 'undefined') {
					const decoder = new TextDecoder('utf-8')
					return decoder.decode(buffer)
				}
				
				// 回退方案：手动转换（兼容旧版本）
				const uint8Array = new Uint8Array(buffer)
				let str = ''
				for (let i = 0; i < uint8Array.length; i++) {
					str += String.fromCharCode(uint8Array[i])
				}
				return str
			} catch (e) {
				console.warn('字符串转换失败，使用十六进制表示:', e)
				return this.toHex(buffer, 256)
			}
		},
		
		/**
		 * 解析蓝牙数据 - 支持呼吸家协议
		 */
		parseBluetoothData(buffer) {
			try {
				// 记录原始数据包（限长十六进制）
				this.safeAppendDebug('data:raw', { len: buffer ? buffer.byteLength : 0, hex: this.toHex(buffer, 64) })
				
				// 将ArrayBuffer转换为字符串（兼容方式）
				const dataString = this.arrayBufferToString(buffer)
				
				this.safeAppendDebug('data:string', { raw: dataString })
				console.log(`[数据解析] 接收到数据: ${dataString}`)
				
				// 根据协议类型进行解析
				if (dataString.includes('db_ax_fvc')) {
					console.log('[数据解析] 检测到呼吸家FVC测量结果协议')
					this.parseHuxijiaFVCData(dataString)
				} else if (dataString.includes('db_ax_date')) {
					console.log('[数据解析] 检测到呼吸家实时数据协议')
					this.parseHuxijiaRealtimeData(dataString)
				} else if (dataString.includes('db_sk_report_info_b1')) {
					console.log('[数据解析] 检测到呼吸家协议数据')
					this.parseHuxijiaProtocol(dataString)
				} else if (dataString.includes('db_sk_b1_ip')) {
					console.log('[数据解析] 检测到呼吸家握手协议')
					this.parseHuxijiaHandshake(dataString)
				} else {
					console.log('[数据解析] 尝试解析二进制数据')
					// 尝试解析二进制格式（兼容其他设备）
					this.parseBinaryData(buffer)
				}
				
			} catch (error) {
				console.error('数据解析失败:', error)
				this.safeAppendDebug('error:parse', { error: error.message })
			}
		},
		
		/**
		 * 解析呼吸家FVC测量结果协议 - db_ax_fvc
		 */
		parseHuxijiaFVCData(dataString) {
			try {
				// 移除开头的#和结尾的\r\n
				const cleanData = dataString.replace(/^#/, '').replace(/\r\n$/, '')
				const fields = cleanData.split(',')
				
				console.log('[FVC数据] 字段数量:', fields.length, '字段:', fields)
				this.safeAppendDebug('fvc:fields', { count: fields.length, fields: fields.slice(0, 15) })
				
				// 验证协议格式：db_ax_fvc,数据长度,PEF值,FEV1,FVC,MEF75,MEF50,MEF25,MMEF,其他参数...
				if (fields.length >= 15 && fields[0] === 'db_ax_fvc') {
					const protocolData = {
						command: fields[0],           // db_ax_fvc
						dataLength: parseInt(fields[1]) || 0,  // 数据长度
						pef: parseInt(fields[2]) || 0,         // PEF值 L/min
						fev1: parseFloat(fields[3]) || 0,      // FEV1值 L
						fvc: parseFloat(fields[4]) || 0,       // FVC值 L
						mef75: parseFloat(fields[5]) || 0,     // MEF75值 L/s
						mef50: parseFloat(fields[6]) || 0,     // MEF50值 L/s
						mef25: parseFloat(fields[7]) || 0,     // MEF25值 L/s
						mmef: parseFloat(fields[8]) || 0,      // MMEF值 L/s
						// 其他参数
						param9: parseFloat(fields[9]) || 0,
						param10: parseFloat(fields[10]) || 0,
						param11: parseFloat(fields[11]) || 0,
						param12: parseFloat(fields[12]) || 0,
						param13: parseInt(fields[13]) || 0,
						param14: parseInt(fields[14]) || 0,
						// 剩余参数
						additionalParams: fields.slice(15),
						crc: fields[fields.length - 1] || '0'  // 最后一个字段为CRC
					}
					
					// 转换为标准数据格式
					const data = {
						timestamp: Date.now(),
						type: 'huxijia_fvc', // 标记数据类型
						// 设备信息
						deviceInfo: {
							command: protocolData.command,
							dataLength: protocolData.dataLength,
							crc: protocolData.crc
						},
						// 肺功能指标（主要指标）
						lungFunction: {
							pef: protocolData.pef,           // 峰流速值 L/min
							fev1: protocolData.fev1,         // 用力呼气第一秒流量 L
							fvc: protocolData.fvc,           // 用力呼气流量 L
							mef75: protocolData.mef75,       // 75%肺活量时的呼气流速 L/s
							mef50: protocolData.mef50,       // 50%肺活量时的呼气流速 L/s
							mef25: protocolData.mef25,       // 25%肺活量时的呼气流速 L/s
							mmef: protocolData.mmef          // 平均呼气流速 L/s
						},
						// 计算衍生指标
						derived: {
							fev1_fvc_ratio: protocolData.fvc > 0 ? (protocolData.fev1 / protocolData.fvc * 100).toFixed(1) : 0, // FEV1/FVC比值%
							breathRate: this.estimateBreathRate(protocolData.pef), // 基于PEF估算呼吸频率
						},
						// 原始协议数据
						rawProtocol: protocolData
					}
					
					console.log('[FVC数据] 解析完成:', data)
					this.safeAppendDebug('data:fvc', data)
					this.latestData = data
					
					// 同步数据到全局状态
					this.syncToGlobalData()
					console.log('[FVC数据] 数据已同步到全局状态')
					
				} else {
					console.warn('FVC数据协议格式不正确:', fields)
				}
				
			} catch (error) {
				console.error('FVC数据解析失败:', error)
				this.safeAppendDebug('error:fvc', { error: error.message })
			}
		},
		
		/**
		 * 解析呼吸家实时数据协议 - db_ax_date
		 */
		parseHuxijiaRealtimeData(dataString) {
			try {
				// 移除开头的#和结尾的\r\n
				const cleanData = dataString.replace(/^#/, '').replace(/\r\n$/, '')
				const fields = cleanData.split(',')
				
				console.log('[实时数据] 字段数量:', fields.length, '字段:', fields)
				this.safeAppendDebug('realtime:fields', { count: fields.length, fields: fields.slice(0, 10) })
				
				// 验证协议格式：db_ax_date,6,1,数据长度,数据内容,CRC
				if (fields.length >= 5 && fields[0] === 'db_ax_date') {
					const protocolData = {
						command: fields[0],           // db_ax_date
						version: fields[1],           // 6
						type: fields[2],              // 1
						dataLength: parseInt(fields[3]) || 0,  // 数据长度
						rawData: fields[4] || '',     // 原始数据（冒号分隔的数值）
						crc: fields[5] || '0'         // CRC校验码
					}
					
					// 解析数据内容（冒号分隔的数值）
					const dataValues = protocolData.rawData.split(':').map(v => {
						const num = parseInt(v)
						return isNaN(num) ? 0 : num
					})
					
					// 转换为标准数据格式
					const data = {
						timestamp: Date.now(),
						type: 'huxijia_realtime', // 标记数据类型
						// 设备信息
						deviceInfo: {
							command: protocolData.command,
							version: protocolData.version,
							dataLength: protocolData.dataLength,
							crc: protocolData.crc
						},
						// 实时数据（根据呼吸家协议，这些可能是流量曲线数据点）
						realtimeData: {
							values: dataValues,
							count: dataValues.length,
							// 简单统计
							max: Math.max(...dataValues),
							min: Math.min(...dataValues),
							avg: dataValues.length > 0 ? Math.round(dataValues.reduce((a, b) => a + b, 0) / dataValues.length) : 0
						},
						// 原始协议数据
						rawProtocol: protocolData
					}
					
					console.log('[实时数据] 解析完成:', data)
					this.safeAppendDebug('data:realtime', data)
					this.latestData = data
					
					// 同步数据到全局状态
					this.syncToGlobalData()
					console.log('[实时数据] 数据已同步到全局状态')
					
				} else {
					console.warn('实时数据协议格式不正确:', fields)
				}
				
			} catch (error) {
				console.error('实时数据解析失败:', error)
				this.safeAppendDebug('error:realtime', { error: error.message })
			}
		},
		
		/**
		 * 解析呼吸家协议数据包 - db_sk_report_info_b1
		 */
		parseHuxijiaProtocol(dataString) {
			try {
				// 移除开头的#和结尾的\r\n或,da
				const cleanData = dataString.replace(/^#/, '').replace(/(\r\n|,da)$/, '')
				const fields = cleanData.split(',')
				
				this.safeAppendDebug('protocol:fields', { count: fields.length, fields: fields.slice(0, 10) })
				
				// 验证协议格式
				if (fields.length < 20 || fields[0] !== 'db_sk_report_info_b1') {
					console.warn('呼吸家协议格式不正确')
					return
				}
				
				// 解析字段（根据协议文档）
				const protocolData = {
					command: fields[0],           // db_sk_report_info_b1
					terminalType: fields[1],      // 0b1
					imei: fields[2],              // 设备IMEI
					protocolVersion: fields[3],   // 协议版本
					channelId: fields[4],         // 渠道号
					messageLength: parseInt(fields[5]) || 0,
					totalDataCount: parseInt(fields[6]) || 0,    // 存储数据总量
					currentDataIndex: parseInt(fields[7]) || 0,  // 当前发送第n条数据
					dataTime: fields[8],          // 数据存储时间
					gender: parseInt(fields[9]) || 0,            // 性别 0男1女
					age: parseInt(fields[10]) || 0,              // 年龄
					height: parseInt(fields[11]) || 0,           // 身高cm
					weight: parseInt(fields[12]) || 0,           // 体重kg
					pef: parseInt(fields[13]) || 0,              // PEF值 L/min
					fev1: parseFloat(fields[14]) || 0,           // FEV1值 L
					fvc: parseFloat(fields[15]) || 0,            // FVC值 L
					mef75: parseFloat(fields[16]) || 0,          // MEF75值 L/s
					mef50: parseFloat(fields[17]) || 0,          // MEF50值 L/s
					mef25: parseFloat(fields[18]) || 0,          // MEF25值 L/s
					mmef: parseFloat(fields[19]) || 0,           // MMEF值 L/s
					reserved: fields[20] || '0',                 // 预留字段
					curveData: fields[21] || '',                 // 曲线数据
					crc: fields[22] || '0'                       // CRC校验码
				}
				
				// 转换为标准数据格式
				const data = {
					timestamp: Date.now(),
					type: 'huxijia', // 标记数据类型
					// 基本信息
					deviceInfo: {
						imei: protocolData.imei,
						protocolVersion: protocolData.protocolVersion,
						dataTime: protocolData.dataTime,
						totalDataCount: protocolData.totalDataCount,
						currentDataIndex: protocolData.currentDataIndex
					},
					// 患者信息
					patientInfo: {
						gender: protocolData.gender === 0 ? '男' : '女',
						age: protocolData.age,
						height: protocolData.height,
						weight: protocolData.weight
					},
					// 肺功能指标（主要指标）
					lungFunction: {
						pef: protocolData.pef,           // 峰流速值 L/min
						fev1: protocolData.fev1,         // 用力呼气第一秒流量 L
						fvc: protocolData.fvc,           // 用力呼气流量 L
						mef75: protocolData.mef75,       // 75%肺活量时的呼气流速 L/s
						mef50: protocolData.mef50,       // 50%肺活量时的呼气流速 L/s
						mef25: protocolData.mef25,       // 25%肺活量时的呼气流速 L/s
						mmef: protocolData.mmef          // 平均呼气流速 L/s
					},
					// 计算衍生指标
					derived: {
						fev1_fvc_ratio: protocolData.fvc > 0 ? (protocolData.fev1 / protocolData.fvc * 100).toFixed(1) : 0, // FEV1/FVC比值%
						breathRate: this.estimateBreathRate(protocolData.pef), // 基于PEF估算呼吸频率
					},
					// 原始协议数据
					rawProtocol: protocolData
				}
				
				console.log('[数据解析] 呼吸家协议解析完成:', data)
				this.safeAppendDebug('data:parsed', data)
				this.latestData = data
				
				// 同步数据到全局状态
				this.syncToGlobalData()
				console.log('[数据解析] 数据已同步到全局状态')
				
			} catch (error) {
				console.error('呼吸家协议解析失败:', error)
				this.safeAppendDebug('error:protocol', { error: error.message })
			}
		},
		
		/**
		 * 解析呼吸家握手协议 - db_sk_b1_ip
		 */
		parseHuxijiaHandshake(dataString) {
			try {
				this.safeAppendDebug('handshake:received', { data: dataString })
				
				// 这是设备请求患者信息的握手包，需要回复
				// 根据协议文档，需要回复患者信息
				this.respondToHandshake(dataString)
				
			} catch (error) {
				console.error('握手协议解析失败:', error)
			}
		},
		
		/**
		 * 回复握手协议
		 */
		respondToHandshake(requestData) {
			try {
				// 解析请求数据
				const cleanData = requestData.replace(/^#/, '').replace(/(\r\n|,da)$/, '')
				const fields = cleanData.split(',')
				
				if (fields.length < 7 || fields[0] !== 'db_sk_b1_ip') {
					console.warn('握手请求格式不正确')
					return
				}
				
				// 构建回复数据（使用默认患者信息）
				const response = [
					'#db_sk_b1_ip',
					fields[1],  // 终端类型
					fields[2],  // IMEI
					fields[3],  // 协议版本
					fields[4],  // 渠道号
					'20',       // 消息长度
					'1',        // 结果：1成功
					'400',      // PEF预计值
					'2.5',      // FEV1预计值
					'3.0',      // FVC预计值
					'0.01',     // PEF系数
					'-0.01',    // FEV1系数
					'0.01',     // FVC系数
					'0',        // 性别：0男
					'30',       // 年龄
					'170',      // 身高
					'65',       // 体重
					'0',        // 设备更新标志
					new Date().toISOString().replace('T', ' ').substring(0, 19), // 当前时间
					'0'         // CRC校验码
				].join(',') + '\r\n'
				
				this.safeAppendDebug('handshake:response', { response })
				
				// 发送回复（如果已连接且存在写入特征）
				if (this.connectedDeviceId && this.connectedServiceId && this.writeCharacteristicId) {
					const buffer = new TextEncoder().encode(response)
					uni.writeBLECharacteristicValue({
						deviceId: this.connectedDeviceId,
						serviceId: this.connectedServiceId,
						characteristicId: this.writeCharacteristicId,
						value: buffer,
						success: () => {
							this.safeAppendDebug('handshake:sent', { success: true })
						},
						fail: (error) => {
							console.error('握手回复写入失败:', error)
							this.safeAppendDebug('handshake:error', { error })
						}
					})
				} else {
					console.warn('握手回复失败：未记录写入特征或服务ID')
				}
			} catch (error) {
				console.error('握手回复失败:', error)
			}
		},
		
		/**
		 * 基于PEF估算呼吸频率（简单算法）
		 */
		estimateBreathRate(pef) {
			if (!pef || pef <= 0) return 0
			// 简单的经验公式：正常成人呼吸频率12-20次/分钟
			// PEF正常值约300-600 L/min，可以做简单映射
			const normalizedPef = Math.max(100, Math.min(800, pef))
			const breathRate = Math.round(12 + (normalizedPef - 300) / 50)
			return Math.max(8, Math.min(30, breathRate)) // 限制在合理范围内
		},
		
		/**
		 * 解析二进制数据（兼容模式）
		 */
		parseBinaryData(buffer) {
			try {
				const dataView = new DataView(buffer)
				
				// 验证数据长度
				if (buffer.byteLength < 16) {
					console.warn('二进制数据长度不足')
					return
				}
				
				// 验证帧头帧尾
				const header = dataView.getUint16(0)
				const footer = dataView.getUint8(15)
				
				if (header !== 0x55AA || footer !== 0xBB) {
					console.warn('二进制数据格式错误')
					return
				}
				
				// 解析数据
				const data = {
					timestamp: Date.now(),
					type: 'binary', // 标记数据类型
					// 基本生理指标
					breathRate: dataView.getUint16(3),
					oxygenSat: dataView.getUint16(5),
					breathDepth: dataView.getUint16(7),
					temperature: dataView.getUint16(9) / 10,
					heartRate: dataView.getUint16(11),
					// 标记为二进制格式
					dataFormat: 'binary'
				}
				
				console.log('[数据解析] 二进制数据解析完成:', data)
				this.safeAppendDebug('data:binary', data)
				this.latestData = data
				
				// 同步数据到全局状态
				this.syncToGlobalData()
				console.log('[数据解析] 二进制数据已同步到全局状态')
				
			} catch (error) {
				console.error('二进制数据解析失败:', error)
			}
		},


		

		

		
		/**
		 * 断开设备连接
		 */
		disconnectDevice() {
			if (this.connectedDeviceId) {
				uni.closeBLEConnection({
					deviceId: this.connectedDeviceId
				})
			}
		},
		
		/**
		 * 获取信号强度等级
		 */
		getSignalLevel(RSSI) {
			if (RSSI >= -50) return 4
			if (RSSI >= -60) return 3
			if (RSSI >= -70) return 2
			if (RSSI >= -80) return 1
			return 0
		},
		
		/**
		 * 格式化时间
		 */
		formatTime(timestamp) {
			const date = new Date(timestamp)
			return date.toLocaleTimeString()
		},
		
		/**
		 * 停止数据定时器
		 */
		stopDataTimer() {
			if (this.dataTimer) {
				clearInterval(this.dataTimer)
				this.dataTimer = null
			}
		},

		/**
		 * 跳转到蓝牙数据页面
		 */
		goToBluetoothData() {
			uni.navigateTo({
				url: '/pages/monitor/index'
			})
		}
	}
}
</script>

<style>
/* 数据卡片样式 */
.card-header {
	display: flex;
	justify-content: space-between;
	align-items: center;
	margin-bottom: 30rpx;
	padding-bottom: 20rpx;
	border-bottom: 2rpx solid #f0f0f0;
}

.card-title {
	font-size: 32rpx;
	font-weight: bold;
	color: #333;
}

.status-indicator {
	padding: 8rpx 16rpx;
	border-radius: 20rpx;
	background: #FFF3E0;
	border: 1rpx solid #F8D8B3;
}

.status-indicator.fresh {
	background: #E8F5E8;
	border-color: #CDE8CD;
}

.status-text {
	font-size: 22rpx;
	color: #E65100;
}

.status-indicator.fresh .status-text {
	color: #2E7D32;
}

/* 协议数据样式 */
.protocol-data {
	display: flex;
	flex-direction: column;
	gap: 30rpx;
}

.section-title {
	font-size: 28rpx;
	font-weight: bold;
	color: #333;
	margin-bottom: 20rpx;
	padding-left: 16rpx;
	border-left: 4rpx solid #2196F3;
}

/* 患者信息网格 */
.info-grid {
	display: grid;
	grid-template-columns: 1fr 1fr;
	gap: 16rpx;
}

.info-item {
	padding: 16rpx;
	background: #f8f9fa;
	border-radius: 8rpx;
	display: flex;
	flex-direction: column;
	align-items: center;
}

.info-label {
	font-size: 22rpx;
	color: #666;
	margin-bottom: 8rpx;
}

.info-value {
	font-size: 26rpx;
	font-weight: bold;
	color: #333;
}

/* 主要指标突出显示 */
.data-item.primary {
	background: linear-gradient(135deg, #E3F2FD, #F3E5F5);
	border: 2rpx solid #2196F3;
}

.data-item.primary .data-value {
	color: #1976D2;
	font-size: 40rpx;
}

/* 详细指标区域 */
.detailed-metrics .data-grid {
	grid-template-columns: 1fr;
	gap: 12rpx;
}

.detailed-metrics .data-item {
	padding: 16rpx 20rpx;
	background: #fafafa;
	border-left: 3rpx solid #FF9800;
}

.detailed-metrics .data-label {
	font-size: 24rpx;
}

.detailed-metrics .data-value {
	font-size: 32rpx;
	color: #FF9800;
}

/* 设备信息样式 */
.device-info .info-grid {
	grid-template-columns: 1fr;
	gap: 12rpx;
}

.device-info .info-item {
	flex-direction: row;
	justify-content: space-between;
	background: #f0f8ff;
	border: 1rpx solid #e1f5fe;
}

.device-info .info-label {
	margin-bottom: 0;
	color: #1976D2;
}

.device-info .info-value {
	color: #333;
	font-family: monospace;
}

/* 二进制数据兼容样式 */
.binary-data .data-grid {
	grid-template-columns: 1fr 1fr;
	gap: 20rpx;
}

.data-meta { display:flex; align-items:center; gap: 12rpx; }
.status-chip { font-size:20rpx; padding: 4rpx 10rpx; border-radius: 12rpx; }
.status-chip.fresh { background:#E8F5E8; color:#2E7D32; border:1rpx solid #CDE8CD; }
.status-chip.stale { background:#FFF3E0; color:#E65100; border:1rpx solid #F8D8B3; }
.container {
	padding: 20rpx;
	background-color: #f5f5f5;
	min-height: 100vh;
}

.header {
	text-align: center;
	margin-bottom: 40rpx;
}

.logo {
	width: 120rpx;
	height: 120rpx;
	margin-bottom: 20rpx;
}

.title {
	display: block;
	font-size: 36rpx;
	font-weight: bold;
	color: #333;
	margin-bottom: 10rpx;
}

.subtitle {
	display: block;
	font-size: 24rpx;
	color: #666;
}

.bluetooth-status {
	margin-bottom: 30rpx;
}

.status-card {
	display: flex;
	align-items: center;
	background: white;
	border-radius: 16rpx;
	padding: 30rpx;
	box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.1);
}

.status-card.connected {
	border-left: 8rpx solid #4CAF50;
}

.status-card.disconnected {
	border-left: 8rpx solid #FF5722;
}

.status-icon {
	margin-right: 20rpx;
	font-size: 48rpx;
}

.status-icon.connected {
	color: #4CAF50;
}

.status-icon.disconnected {
	color: #FF5722;
}

.status-info {
	flex: 1;
}

.status-title {
	display: block;
	font-size: 28rpx;
	font-weight: bold;
	color: #333;
	margin-bottom: 8rpx;
}

.status-device {
	display: block;
	font-size: 24rpx;
	color: #666;
}

.action-buttons {
	display: flex;
	flex-direction: column;
	gap: 20rpx;
	margin-bottom: 30rpx;
}

.button-row {
	display: flex;
	gap: 20rpx;
}

.button-row .btn {
	flex: 1;
}
.env-warning {
	color: #FF5722;
	font-size: 24rpx;
}
.btn {
	padding: 24rpx;
	border-radius: 12rpx;
	font-size: 28rpx;
	background-color: #3cc51f;
	color: white;
}
.debug-panel { background: white; border-radius: 16rpx; padding: 20rpx; box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.1); margin-top: 20rpx; }
.debug-scroll { max-height: 300rpx; }
.debug-item { padding: 10rpx 0; border-bottom: 1rpx solid #eee; }
.debug-text { font-size: 22rpx; color: #555; word-break: break-all; }

.btn:disabled {
	opacity: 0.6;
}

.btn-primary {
	background: linear-gradient(135deg, #2196F3, #1976D2);
}

.btn-success {
	background: linear-gradient(135deg, #4CAF50, #388E3C);
}

.btn-info {
	background: linear-gradient(135deg, #00BCD4, #0097A7);
}

.btn-danger {
	background: linear-gradient(135deg, #F44336, #D32F2F);
}

.device-list {
	background: white;
	border-radius: 16rpx;
	padding: 20rpx;
	margin-bottom: 30rpx;
	box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.1);
}

.list-header {
	margin-bottom: 20rpx;
}

.list-title {
	font-size: 28rpx;
	font-weight: bold;
	color: #333;
}

.device-scroll {
	max-height: 300rpx;
}

.device-scroll.enhanced {
	max-height: 400rpx;
	border: 1rpx solid #e0e0e0;
	border-radius: 8rpx;
}

.device-item {
	display: flex;
	align-items: center;
	padding: 20rpx;
	border-bottom: 1rpx solid #eee;
	position: relative;
}

.device-item:last-child {
	border-bottom: none;
}

.device-info {
	flex: 1;
}

.device-name {
	display: block;
	font-size: 28rpx;
	font-weight: bold;
	color: #333;
	margin-bottom: 8rpx;
}
.tags { display:flex; gap: 8rpx; margin-bottom: 8rpx; }
.badge { font-size: 20rpx; padding: 2rpx 8rpx; border-radius: 12rpx; }
.badge-copd { background:#FFF0F0; color:#D32F2F; border: 1rpx solid #F8BFBF; }
.badge-connectable { background:#E3F2FD; color:#1565C0; border: 1rpx solid #BBDEFB; }

.device-id {
	display: block;
	font-size: 20rpx;
	color: #999;
}

.device-signal {
	text-align: center;
	margin-right: 20rpx;
}

.signal-text {
	display: block;
	font-size: 20rpx;
	color: #666;
	margin-bottom: 8rpx;
}

.signal-bars {
	display: flex;
	gap: 4rpx;
}

.bar {
	width: 6rpx;
	height: 16rpx;
	background: #ddd;
	border-radius: 3rpx;
}

.bar.active {
	background: #4CAF50;
}

.connect-status {
	position: absolute;
	top: 20rpx;
	right: 20rpx;
}

.connected-text {
	font-size: 20rpx;
	color: #4CAF50;
	background: #E8F5E8;
	padding: 4rpx 12rpx;
	border-radius: 12rpx;
}

.data-display {
	margin-bottom: 30rpx;
}

.data-card {
	background: white;
	border-radius: 16rpx;
	padding: 30rpx;
	box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.1);
}

.data-header {
	display: flex;
	justify-content: space-between;
	align-items: center;
	margin-bottom: 20rpx;
}

.data-title {
	font-size: 28rpx;
	font-weight: bold;
	color: #333;
}

.data-time {
	font-size: 20rpx;
	color: #999;
}

.data-grid {
	display: grid;
	grid-template-columns: 1fr 1fr;
	gap: 20rpx;
}

.data-item {
	text-align: center;
	padding: 20rpx;
	background: #f8f9fa;
	border-radius: 12rpx;
}

.data-label {
	display: block;
	font-size: 24rpx;
	color: #666;
	margin-bottom: 8rpx;
}

.data-value {
	display: block;
	font-size: 36rpx;
	font-weight: bold;
	color: #2196F3;
	margin-bottom: 4rpx;
}

.data-unit {
	display: block;
	font-size: 20rpx;
	color: #999;
}
</style>
