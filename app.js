const config = require('./config')
const cloudSync = require('./utils/cloudSync')

App({
  async onLaunch() {
    await this.initCloud()
    if (this.globalData.cloudReady) {
      // 一次性清理之前积压的冗余 user_profile 文档
      cloudSync.cleanupOldProfiles().catch(e => console.warn('清理 profile 失败:', e))
      // 从云端同步数据（换手机时自动恢复历史记录）
      const storage = require('./utils/storage')
      storage.syncFromCloud().then(result => {
        console.log('[app] 云端同步完成: ' + result.records + ' 条记录, profile=' + result.profile)
      }).catch(e => console.warn('[app] 云端同步失败:', e))
    }
  },
  async initCloud() {
    if (!config.cloudEnvId) {
      console.warn('未配置云开发环境 ID，跳过云同步')
      this.globalData.cloudReady = false
      return
    }
    if (!wx.cloud) {
      console.warn('当前基础库不支持云开发')
      this.globalData.cloudReady = false
      return
    }
    try {
      wx.cloud.init({
        env: config.cloudEnvId,
        traceUser: true
      })
      this.globalData.cloudReady = true
      console.log('[app] 云环境初始化成功')
    } catch (e) {
      console.error('[app] 云环境初始化失败:', e.errMsg || e.message)
      this.globalData.cloudReady = false
      return
    }
    // 单独尝试获取 openid（云函数可能未部署，失败不影响数据库能力）
    try {
      const testRes = await wx.cloud.callFunction({
        name: 'getOpenId',
        data: {}
      })
      if (testRes.result && testRes.result.openid) {
        this.globalData.openid = testRes.result.openid
        console.log('[app] openid:', testRes.result.openid)
      }
    } catch (e) {
      console.warn('[app] getOpenId 云函数调用失败（不影响数据库操作）:', e.errMsg || e.message)
    }
  },
  globalData: {
    cloudReady: false,
    openid: ''
  }
})
