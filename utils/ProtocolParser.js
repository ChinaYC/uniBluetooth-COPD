/**
 * 蓝牙协议数据解析工具类
 * 支持呼吸家协议和二进制数据解析
 */
export class ProtocolParser {
    /**
     * 解析呼吸家协议数据 - db_sk_report_info_b1
     * @param {string} dataString 协议数据字符串
     * @returns {Object|null} 解析后的数据对象
     */
    static parseHuxijiaData(dataString) {
        try {
            // 移除开头的#和结尾的\r\n或,da
            const cleanData = dataString.replace(/^#/, '').replace(/(\r\n|,da)$/, '')
            const fields = cleanData.split(',')
            
            // 验证协议格式
            if (fields.length < 20 || fields[0] !== 'db_sk_report_info_b1') {
                console.warn('呼吸家协议格式不正确')
                return null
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
                crc: fields[fields.length - 1] || '0'        // CRC校验码
            }
            
            // 转换为标准数据格式
            return {
                type: 'huxijia',
                timestamp: Date.now(),
                // 设备信息
                deviceInfo: {
                    imei: protocolData.imei,
                    protocolVersion: protocolData.protocolVersion,
                    channelId: protocolData.channelId
                },
                // 患者信息
                patientInfo: {
                    gender: protocolData.gender === 0 ? '男' : '女',
                    age: protocolData.age,
                    height: protocolData.height,
                    weight: protocolData.weight
                },
                // 肺功能指标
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
                    fev1_fvc_ratio: protocolData.fvc > 0 ? (protocolData.fev1 / protocolData.fvc * 100).toFixed(1) : 0,
                    breathRate: this.estimateBreathRate(protocolData.pef)
                },
                // 原始协议数据
                rawProtocol: protocolData
            }
            
        } catch (error) {
            console.error('呼吸家协议解析失败:', error)
            return null
        }
    }
    
    /**
     * 解析呼吸家FVC测量结果协议 - db_ax_fvc
     * @param {string} dataString 协议数据字符串
     * @returns {Object|null} 解析后的数据对象
     */
    static parseHuxijiaFVCData(dataString) {
        try {
            // 移除开头的#和结尾的\r\n
            const cleanData = dataString.replace(/^#/, '').replace(/\r\n$/, '')
            const fields = cleanData.split(',')
            
            // 验证协议格式：db_ax_fvc,数据长度,PEF值,FEV1,FVC,MEF75,MEF50,MEF25,MMEF,其他参数...
            if (fields.length < 15 || fields[0] !== 'db_ax_fvc') {
                console.warn('FVC协议格式不正确')
                return null
            }
            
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
                crc: fields[fields.length - 1] || '0'  // 最后一个字段为CRC
            }
            
            // 转换为标准数据格式
            return {
                timestamp: Date.now(),
                type: 'huxijia_fvc',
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
                    fev1_fvc_ratio: protocolData.fvc > 0 ? (protocolData.fev1 / protocolData.fvc * 100).toFixed(1) : 0,
                    breathRate: this.estimateBreathRate(protocolData.pef)
                },
                // 原始协议数据
                rawProtocol: protocolData
            }
            
        } catch (error) {
            console.error('FVC协议解析失败:', error)
            return null
        }
    }
    
    /**
     * 解析二进制数据（兼容其他设备）
     * @param {ArrayBuffer} buffer 二进制数据缓冲区
     * @returns {Object|null} 解析后的数据对象
     */
    static parseBinaryData(buffer) {
        try {
            if (buffer.byteLength < 16) {
                console.warn('二进制数据长度不足')
                return null
            }
            
            const dataView = new DataView(buffer)
            
            // 验证帧头帧尾
            const header = dataView.getUint16(0)
            const footer = dataView.getUint8(15)
            
            if (header !== 0x55AA || footer !== 0xBB) {
                console.warn('二进制数据帧头帧尾不正确')
                return null
            }
            
            return {
                type: 'binary',
                timestamp: Date.now(),
                vitals: {
                    breathRate: dataView.getUint16(3),
                    oxygenSat: dataView.getUint16(5),
                    temperature: dataView.getUint16(9) / 10,
                    heartRate: dataView.getUint16(11)
                }
            }
            
        } catch (error) {
            console.error('二进制数据解析失败:', error)
            return null
        }
    }
    
    /**
     * ArrayBuffer转字符串（兼容方法）
     * @param {ArrayBuffer} buffer 数据缓冲区
     * @returns {string} 转换后的字符串
     */
    static arrayBufferToString(buffer) {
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
            console.warn('字符串转换失败:', e)
            return ''
        }
    }
    
    /**
     * 基于PEF估算呼吸频率（简单算法）
     * @param {number} pef PEF值
     * @returns {number} 估算的呼吸频率
     */
    static estimateBreathRate(pef) {
        if (!pef || pef <= 0) return 0
        // 简单的经验公式：正常成人呼吸频率12-20次/分钟
        // PEF正常值约300-600 L/min，可以做简单映射
        const normalizedPef = Math.max(100, Math.min(800, pef))
        const breathRate = Math.round(12 + (normalizedPef - 300) / 50)
        return Math.max(8, Math.min(30, breathRate)) // 限制在合理范围内
    }
    
    /**
     * 自动解析蓝牙数据（根据数据内容自动选择解析方法）
     * @param {ArrayBuffer} buffer 数据缓冲区
     * @returns {Object|null} 解析后的数据对象
     */
    static parseBluetoothData(buffer) {
        try {
            // 将ArrayBuffer转换为字符串
            const dataString = this.arrayBufferToString(buffer)
            
            console.log(`[数据解析] 接收到数据: ${dataString}`)
            
            // 根据协议类型进行解析
            if (dataString.includes('db_ax_fvc')) {
                console.log('[数据解析] 检测到呼吸家FVC测量结果协议')
                return this.parseHuxijiaFVCData(dataString)
            } else if (dataString.includes('db_sk_report_info_b1')) {
                console.log('[数据解析] 检测到呼吸家协议数据')
                return this.parseHuxijiaData(dataString)
            } else {
                console.log('[数据解析] 尝试解析二进制数据')
                // 尝试解析二进制格式（兼容其他设备）
                return this.parseBinaryData(buffer)
            }
            
        } catch (error) {
            console.error('数据解析失败:', error)
            return null
        }
    }
}