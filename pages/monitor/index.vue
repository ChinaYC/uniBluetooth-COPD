<template>
	<view class="container">
		<!-- 页面标题 -->
		<view class="header">
			<text class="title">蓝牙数据监控</text>
			<text class="subtitle">实时监测数据</text>
		</view>
		
		<!-- 连接状态 -->
		<view class="connection-status">
			<view class="status-card" :class="{'connected': isConnectedComputed, 'disconnected': !isConnectedComputed}">
				<view class="status-icon">
					<text class="iconfont" :class="isConnectedComputed ? 'icon-bluetooth-connected' : 'icon-bluetooth-off'"></text>
				</view>
				<view class="status-info">
					<text class="status-title">{{ isConnectedComputed ? '已连接' : '未连接' }}</text>
					<text class="status-device">{{ connectedDevice || '无设备' }}</text>
				</view>
			</view>
		</view>
		
		<!-- 实时数据展示 -->
		<view class="data-section">
			<view class="section-header">
				<text class="section-title">实时数据</text>
				<view class="data-status" :class="{ active: isDataFresh }">
					<text class="status-dot"></text>
					<text class="status-text">{{ dataStatusText }}</text>
				</view>
			</view>
			
			<!-- 呼吸家协议数据展示 -->
			<view v-if="currentData && currentData.lungFunction" class="protocol-data">
				<!-- 主要肺功能指标 -->
				<view class="metrics-grid primary-metrics">
					<view class="metric-card highlight">
						<text class="metric-label">峰流速值</text>
						<text class="metric-value">{{ currentData.lungFunction.pef }}</text>
						<text class="metric-unit">L/min</text>
						<text class="metric-name">PEF</text>
					</view>
					
					<view class="metric-card highlight">
						<text class="metric-label">用力呼气第一秒流量</text>
						<text class="metric-value">{{ currentData.lungFunction.fev1 }}</text>
						<text class="metric-unit">L</text>
						<text class="metric-name">FEV1</text>
					</view>
					
					<view class="metric-card highlight">
						<text class="metric-label">用力呼气流量</text>
						<text class="metric-value">{{ currentData.lungFunction.fvc }}</text>
						<text class="metric-unit">L</text>
						<text class="metric-name">FVC</text>
					</view>
					
					<view class="metric-card" v-if="currentData.derived?.fev1_fvc_ratio">
						<text class="metric-label">FEV1/FVC比值</text>
						<text class="metric-value">{{ currentData.derived.fev1_fvc_ratio }}</text>
						<text class="metric-unit">%</text>
						<text class="metric-name">比值</text>
					</view>
				</view>
				
				<!-- 详细呼气流速指标 -->
				<view class="metrics-grid secondary-metrics">
					<view class="metric-card">
						<text class="metric-label">75%肺活量呼气流速</text>
						<text class="metric-value">{{ currentData.lungFunction.mef75 }}</text>
						<text class="metric-unit">L/s</text>
						<text class="metric-name">MEF75</text>
					</view>
					
					<view class="metric-card">
						<text class="metric-label">50%肺活量呼气流速</text>
						<text class="metric-value">{{ currentData.lungFunction.mef50 }}</text>
						<text class="metric-unit">L/s</text>
						<text class="metric-name">MEF50</text>
					</view>
					
					<view class="metric-card">
						<text class="metric-label">25%肺活量呼气流速</text>
						<text class="metric-value">{{ currentData.lungFunction.mef25 }}</text>
						<text class="metric-unit">L/s</text>
						<text class="metric-name">MEF25</text>
					</view>
					
					<view class="metric-card">
						<text class="metric-label">平均呼气流速</text>
						<text class="metric-value">{{ currentData.lungFunction.mmef }}</text>
						<text class="metric-unit">L/s</text>
						<text class="metric-name">MMEF</text>
					</view>
					
					<view class="metric-card" v-if="currentData.derived?.breathRate">
						<text class="metric-label">估算呼吸频率</text>
						<text class="metric-value">{{ currentData.derived.breathRate }}</text>
						<text class="metric-unit">次/分</text>
						<text class="metric-name">呼吸频率</text>
					</view>
				</view>
				
				<!-- 患者信息 -->
				<view class="patient-section" v-if="currentData.patientInfo">
					<text class="subsection-title">患者信息</text>
					<view class="patient-info">
						<view class="patient-item">
							<text class="patient-label">性别</text>
							<text class="patient-value">{{ currentData.patientInfo.gender }}</text>
						</view>
						<view class="patient-item">
							<text class="patient-label">年龄</text>
							<text class="patient-value">{{ currentData.patientInfo.age }}岁</text>
						</view>
						<view class="patient-item">
							<text class="patient-label">身高</text>
							<text class="patient-value">{{ currentData.patientInfo.height }}cm</text>
						</view>
						<view class="patient-item">
							<text class="patient-label">体重</text>
							<text class="patient-value">{{ currentData.patientInfo.weight }}kg</text>
						</view>
					</view>
				</view>
			</view>
			
			<!-- 二进制格式数据展示（兼容模式） -->
			<view v-else-if="currentData" class="binary-data">
				<view class="metrics-grid">
					<view class="metric-card">
						<text class="metric-label">呼吸频率</text>
						<text class="metric-value">{{ currentData.breathRate || 0 }}</text>
						<text class="metric-unit">次/分</text>
					</view>
					
					<view class="metric-card">
						<text class="metric-label">血氧饱和度</text>
						<text class="metric-value">{{ currentData.oxygenSat || 0 }}</text>
						<text class="metric-unit">%</text>
					</view>
					
					<view class="metric-card">
						<text class="metric-label">心率</text>
						<text class="metric-value">{{ currentData.heartRate || 0 }}</text>
						<text class="metric-unit">次/分</text>
					</view>
					
					<view class="metric-card">
						<text class="metric-label">体温</text>
						<text class="metric-value">{{ currentData.temperature || 0 }}</text>
						<text class="metric-unit">°C</text>
					</view>
				</view>
			</view>
			
			<!-- 无数据状态 -->
			<view v-else class="no-data">
				<text class="no-data-text">暂无数据</text>
				<text class="no-data-hint">请确保设备已连接并正在发送数据</text>
			</view>
		</view>
		
		<!-- 数据状态指示器 -->
		<view class="status-indicator" v-if="latestData">
			<view class="status-item">
				<text class="status-label">数据状态：</text>
				<text class="status-value" :class="isDataFresh ? 'fresh' : 'stale'">{{ dataStatusText }}</text>
			</view>
			<view class="status-item">
				<text class="status-label">最后更新：</text>
				<text class="status-value">{{ formatTimeAgo(latestData.timestamp) }}</text>
			</view>
		</view>
		
		<!-- 历史数据图表 -->
		<view class="chart-section" v-if="dataHistory.length > 0">
			<view class="section-header">
				<text class="section-title">数据趋势</text>
			</view>
			
			<view class="chart-container">
				<view class="chart-item" v-for="(item, index) in dataHistory.slice(-10)" :key="index">
					<view class="chart-bar" :style="{ height: getChartHeight(item.oxygenSat) + '%' }"></view>
					<view class="chart-label">{{ formatShortTime(item.timestamp) }}</view>
				</view>
			</view>
			
			<view class="chart-legend">
				<text class="legend-text">血氧饱和度趋势（最近10个数据点）</text>
			</view>
		</view>
		
		<!-- 调试信息 -->
		<view class="debug-section" v-if="debugLogs.length > 0">
			<view class="section-header">
				<text class="section-title">调试信息</text>
				<text class="debug-count">({{ debugLogs.length }})</text>
			</view>
			
			<scroll-view class="debug-scroll" scroll-y>
				<view class="debug-item" v-for="(log, index) in debugLogs" :key="index">
					<text class="debug-text">{{ log }}</text>
				</view>
			</scroll-view>
		</view>
		
		<!-- 无数据提示 -->
		<view class="empty-state" v-if="!latestData && !isConnectedComputed">
			<view class="empty-icon">📱</view>
			<text class="empty-title">暂无数据</text>
			<text class="empty-desc">请返回首页连接蓝牙设备</text>
			<button class="btn btn-primary" @click="goToHome">返回首页</button>
		</view>
	</view>
</template>

<script>
export default {
	data() {
		return {
			isConnected: false,
			connectedDevice: '',
			connectedDeviceId: '',
			latestData: null,
			dataHistory: [],
			debugLogs: [],
			dataTimer: null,
			// 数据同步定时器
			syncTimer: null,
			// 全局数据同步间隔（毫秒）
			syncInterval: 1000
		}
	},
	
	onLoad() {
		// 从全局状态获取数据
		this.syncDataFromGlobal()
		// 设置数据同步定时器
		this.syncTimer = setInterval(() => {
			this.syncDataFromGlobal()
		}, this.syncInterval)
	},
	
	onUnload() {
		// 页面卸载时清理定时器
		if (this.syncTimer) {
			clearInterval(this.syncTimer)
			this.syncTimer = null
		}
	},
	
	computed: {
		// 当前数据
		currentData() {
			try {
				const globalData = getApp().globalData;
				return this.latestData || globalData?.latestData || null;
			} catch (e) {
				console.warn('获取全局数据失败:', e);
				return this.latestData || null;
			}
		},
		
		// 连接状态
		isConnectedComputed() {
			try {
				const globalData = getApp().globalData;
				return this.isConnected || globalData?.isConnected || false;
			} catch (e) {
				console.warn('获取连接状态失败:', e);
				return this.isConnected || false;
			}
		},
		
		// 设备信息
		deviceInfo() {
			try {
				const globalData = getApp().globalData;
				return globalData?.deviceInfo || null;
			} catch (e) {
				console.warn('获取设备信息失败:', e);
				return null;
			}
		},
		
		// 数据是否新鲜
		isDataFresh() {
			const data = this.currentData;
			if (!data || !data.timestamp) return false;
			const now = Date.now();
			const dataTime = data.timestamp;
			return (now - dataTime) < 10000; // 10秒内的数据认为是新鲜的
		},
		
		// 数据状态文本
		dataStatusText() {
			const data = this.currentData;
			if (!data) return '无数据';
			if (this.isDataFresh) return '实时';
			return '延迟';
		},
		
		// SpO2趋势数据
		spo2TrendData() {
			const history = this.dataHistory || [];
			return history.slice(-20).map((item, index) => ({
				x: index,
				y: item.oxygenSat || 0
			}));
		}
	},
	
	methods: {
		/**
		 * 从全局状态同步数据
		 */
		syncDataFromGlobal() {
			try {
				// 获取全局数据
				const app = getApp()
				if (app && app.globalData) {
					const oldConnected = this.isConnected
					const oldDataTime = this.latestData?.timestamp
					
					this.isConnected = app.globalData.isConnected || false
					this.connectedDevice = app.globalData.connectedDevice || ''
					this.connectedDeviceId = app.globalData.connectedDeviceId || ''
					this.latestData = app.globalData.latestData || null
					this.debugLogs = app.globalData.debugLogs || []
					
					// 添加控制台调试日志
					const newDataTime = this.latestData?.timestamp
					if (oldConnected !== this.isConnected || oldDataTime !== newDataTime) {
						console.log(`${new Date().toLocaleTimeString()} 监控页面数据更新:`, {
							connected: this.isConnected,
							device: this.connectedDevice,
							hasNewData: oldDataTime !== newDataTime,
							dataType: this.latestData?.type || 'none',
							timestamp: newDataTime
						})
					}
					
					// 更新历史数据
					if (this.latestData) {
						this.updateDataHistory(this.latestData)
					}
				}
			} catch (e) {
				console.error('同步全局数据失败:', e)
			}
		},
		
		/**
		 * 更新历史数据
		 */
		updateDataHistory(newData) {
			// 避免重复添加相同时间戳的数据
			const exists = this.dataHistory.some(item => item.timestamp === newData.timestamp)
			if (!exists) {
				this.dataHistory.push({
					...newData,
					timestamp: newData.timestamp
				})
				// 保持最近50个数据点
				if (this.dataHistory.length > 50) {
					this.dataHistory.shift()
				}
			}
		},
		
		/**
		 * 获取图表高度百分比
		 */
		getChartHeight(value) {
			// 血氧饱和度范围 70-100%，映射到10-90%高度
			const min = 70
			const max = 100
			const percentage = ((value - min) / (max - min)) * 80 + 10
			return Math.max(10, Math.min(90, percentage))
		},
		
		/**
		 * 格式化时间
		 */
		formatTime(timestamp) {
			const date = new Date(timestamp)
			return date.toLocaleString()
		},
		
		/**
		 * 格式化短时间
		 */
		formatShortTime(timestamp) {
			const date = new Date(timestamp)
			return date.toLocaleTimeString().slice(0, 5)
		},
		
		/**
		 * 格式化相对时间
		 */
		formatTimeAgo(timestamp) {
			const now = Date.now()
			const diff = now - timestamp
			const seconds = Math.floor(diff / 1000)
			const minutes = Math.floor(seconds / 60)
			
			if (seconds < 60) {
				return `${seconds}秒前`
			} else if (minutes < 60) {
				return `${minutes}分钟前`
			} else {
				return `${Math.floor(minutes / 60)}小时前`
			}
		},
		
		/**
		 * 返回首页
		 */
		goToHome() {
			uni.switchTab({
				url: '/pages/index/index'
			})
		}
	}
}
</script>

<style>
.container {
	padding: 20rpx;
	background-color: #f5f5f5;
	min-height: 100vh;
}

.header {
	text-align: center;
	margin-bottom: 40rpx;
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

.connection-status {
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

.data-section {
	margin-bottom: 30rpx;
}

.section-header {
	display: flex;
	justify-content: space-between;
	align-items: center;
	margin-bottom: 20rpx;
}

.section-title {
	font-size: 32rpx;
	font-weight: bold;
	color: #333;
}

.update-time {
	font-size: 24rpx;
	color: #666;
}

.data-grid {
	display: grid;
	grid-template-columns: 1fr 1fr;
	gap: 20rpx;
}

.data-card {
	background: white;
	border-radius: 16rpx;
	padding: 30rpx;
	box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.1);
	text-align: center;
}

.data-icon {
	font-size: 48rpx;
	margin-bottom: 15rpx;
}

.data-content {
	
}

.data-label {
	display: block;
	font-size: 24rpx;
	color: #666;
	margin-bottom: 10rpx;
}

.data-value-wrapper {
	display: flex;
	align-items: baseline;
	justify-content: center;
	gap: 8rpx;
}

.data-value {
	font-size: 48rpx;
	font-weight: bold;
	color: #333;
}

.data-unit {
	font-size: 24rpx;
	color: #666;
}

.status-indicator {
	background: white;
	border-radius: 16rpx;
	padding: 20rpx;
	margin-bottom: 30rpx;
	box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.1);
}

.status-item {
	display: flex;
	justify-content: space-between;
	align-items: center;
	margin-bottom: 10rpx;
}

.status-item:last-child {
	margin-bottom: 0;
}

.status-label {
	font-size: 24rpx;
	color: #666;
}

.status-value {
	font-size: 24rpx;
	font-weight: bold;
}

.status-value.fresh {
	color: #4CAF50;
}

.status-value.stale {
	color: #FF5722;
}

.chart-section {
	margin-bottom: 30rpx;
}

.chart-container {
	display: flex;
	align-items: end;
	justify-content: space-between;
	background: white;
	border-radius: 16rpx;
	padding: 30rpx;
	box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.1);
	height: 200rpx;
}

.chart-item {
	display: flex;
	flex-direction: column;
	align-items: center;
	flex: 1;
}

.chart-bar {
	width: 20rpx;
	background: linear-gradient(180deg, #4CAF50, #81C784);
	border-radius: 10rpx 10rpx 0 0;
	margin-bottom: 10rpx;
	transition: height 0.3s ease;
}

.chart-label {
	font-size: 20rpx;
	color: #666;
	transform: rotate(-45deg);
	white-space: nowrap;
}

.chart-legend {
	text-align: center;
	margin-top: 20rpx;
}

.legend-text {
	font-size: 24rpx;
	color: #666;
}

.debug-section {
	margin-bottom: 30rpx;
}

.debug-count {
	font-size: 24rpx;
	color: #666;
}

.debug-scroll {
	max-height: 300rpx;
	background: white;
	border-radius: 16rpx;
	padding: 20rpx;
	box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.1);
}

.debug-item {
	padding: 10rpx 0;
	border-bottom: 1rpx solid #eee;
}

.debug-text {
	font-size: 22rpx;
	color: #555;
	word-break: break-all;
}

.empty-state {
	text-align: center;
	padding: 100rpx 40rpx;
}

.empty-icon {
	font-size: 80rpx;
	margin-bottom: 20rpx;
}

.empty-title {
	display: block;
	font-size: 32rpx;
	font-weight: bold;
	color: #333;
	margin-bottom: 10rpx;
}

.empty-desc {
	display: block;
	font-size: 24rpx;
	color: #666;
	margin-bottom: 40rpx;
}

.btn {
	padding: 24rpx 48rpx;
	border-radius: 12rpx;
	font-size: 28rpx;
	background: linear-gradient(135deg, #2196F3, #1976D2);
	color: white;
	border: none;
}

/* 数据状态指示器 */
.data-status {
	display: flex;
	align-items: center;
	gap: 8rpx;
	padding: 8rpx 16rpx;
	border-radius: 20rpx;
	background: #FFF3E0;
	border: 1rpx solid #F8D8B3;
}

.data-status.active {
	background: #E8F5E8;
	border-color: #CDE8CD;
}

.status-dot {
	width: 12rpx;
	height: 12rpx;
	border-radius: 50%;
	background: #FF9800;
}

.data-status.active .status-dot {
	background: #4CAF50;
}

.status-text {
	font-size: 22rpx;
	color: #E65100;
}

.data-status.active .status-text {
	color: #2E7D32;
}

/* 协议数据样式 */
.protocol-data {
	display: flex;
	flex-direction: column;
	gap: 30rpx;
}

/* 指标网格 */
.metrics-grid {
	display: grid;
	grid-template-columns: 1fr 1fr;
	gap: 20rpx;
}

.primary-metrics {
	margin-bottom: 30rpx;
}

.secondary-metrics .metrics-grid {
	grid-template-columns: 1fr;
}

/* 指标卡片 */
.metric-card {
	padding: 24rpx;
	background: #ffffff;
	border-radius: 16rpx;
	border: 2rpx solid #f0f0f0;
	display: flex;
	flex-direction: column;
	align-items: center;
	text-align: center;
	position: relative;
	transition: all 0.3s ease;
}

.metric-card.highlight {
	background: linear-gradient(135deg, #E3F2FD, #F3E5F5);
	border-color: #2196F3;
	box-shadow: 0 4rpx 12rpx rgba(33, 150, 243, 0.15);
}

.metric-label {
	font-size: 22rpx;
	color: #666;
	margin-bottom: 12rpx;
	line-height: 1.4;
}

.metric-value {
	font-size: 36rpx;
	font-weight: bold;
	color: #333;
	margin-bottom: 8rpx;
}

.metric-card.highlight .metric-value {
	font-size: 42rpx;
	color: #1976D2;
}

.metric-unit {
	font-size: 20rpx;
	color: #999;
	margin-bottom: 8rpx;
}

.metric-name {
	font-size: 18rpx;
	color: #2196F3;
	font-weight: bold;
	background: rgba(33, 150, 243, 0.1);
	padding: 4rpx 12rpx;
	border-radius: 12rpx;
}

/* 次要指标样式 */
.secondary-metrics .metric-card {
	flex-direction: row;
	justify-content: space-between;
	align-items: center;
	text-align: left;
	padding: 20rpx 24rpx;
	border-left: 4rpx solid #FF9800;
}

.secondary-metrics .metric-label {
	margin-bottom: 0;
	flex: 1;
}

.secondary-metrics .metric-value {
	font-size: 32rpx;
	color: #FF9800;
	margin-bottom: 0;
	margin-right: 8rpx;
}

.secondary-metrics .metric-unit {
	margin-bottom: 0;
	margin-right: 12rpx;
}

.secondary-metrics .metric-name {
	background: rgba(255, 152, 0, 0.1);
	color: #FF9800;
}

/* 患者信息区域 */
.patient-section {
	margin-top: 30rpx;
	padding: 24rpx;
	background: #f8f9fa;
	border-radius: 16rpx;
	border: 1rpx solid #e9ecef;
}

.subsection-title {
	font-size: 28rpx;
	font-weight: bold;
	color: #333;
	margin-bottom: 20rpx;
	padding-left: 16rpx;
	border-left: 4rpx solid #17a2b8;
}

.patient-info {
	display: grid;
	grid-template-columns: 1fr 1fr;
	gap: 16rpx;
}

.patient-item {
	display: flex;
	justify-content: space-between;
	align-items: center;
	padding: 16rpx;
	background: #ffffff;
	border-radius: 8rpx;
	border: 1rpx solid #dee2e6;
}

.patient-label {
	font-size: 24rpx;
	color: #6c757d;
}

.patient-value {
	font-size: 26rpx;
	font-weight: bold;
	color: #333;
}

/* 二进制数据兼容样式 */
.binary-data .metrics-grid {
	grid-template-columns: 1fr 1fr;
}

.binary-data .metric-card {
	border-left: 4rpx solid #6c757d;
}

/* 无数据状态 */
.no-data {
	text-align: center;
	padding: 80rpx 40rpx;
	color: #999;
}

.no-data-text {
	font-size: 32rpx;
	margin-bottom: 16rpx;
	display: block;
}

.no-data-hint {
	font-size: 24rpx;
	color: #ccc;
	display: block;
}
</style>