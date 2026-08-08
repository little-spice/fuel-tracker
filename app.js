App({
  onLaunch() {
    // 静默登录：仅获取临时 code，无需用户授权弹窗
    wx.login({
      success: (res) => {
        if (res.code) {
          // code 仅用于标记本次会话，不做后端换取 openid
          this.globalData.loginCode = res.code
        }
      }
    })
  },
  globalData: {
    loginCode: ''
  }
})
