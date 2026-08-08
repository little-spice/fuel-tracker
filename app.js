const config = require('./config')

App({
  async onLaunch() {
    await this.initCloud()
    if (this.globalData.cloudReady) {
      await this.fetchOpenId()
    }
  },
  initCloud() {
    if (!config.cloudEnvId) {
      console.warn('未配置云开发环境 ID，跳过云同步')
      return
    }
    if (!wx.cloud) {
      console.warn('当前基础库不支持云开发')
      return
    }
    wx.cloud.init({
      env: config.cloudEnvId,
      traceUser: true
    })
    this.globalData.cloudReady = true
  },
  async fetchOpenId() {
    try {
      const res = await wx.cloud.callFunction({ name: 'getOpenId' })
      if (res.result && res.result.openid) {
        this.globalData.openid = res.result.openid
      }
    } catch (e) {
      console.warn('获取 openid 失败:', e)
    }
  },
  globalData: {
    cloudReady: false,
    openid: ''
  }
})
