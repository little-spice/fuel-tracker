const storage = require('../../utils/storage')
const oilPrice = require('../../utils/oilPrice')

Page({
  data: {
    records: [],
    totalAmount: '0',
    totalMileage: 0,
    showOilCard: false,
    oilGrades: [],
    priceDate: '',
    nextAdjustDate: ''
  },
  onShow() {
    this.loadRecords()
    this.syncCloud()
    this.loadOilPrice()
  },
  async syncCloud() {
    console.log('[index] 开始同步云端数据...')
    const result = await storage.syncFromCloud()
    console.log('[index] 同步结果:', JSON.stringify(result))
    if (result.records > 0) {
      this.loadRecords()
    }
  },
  loadRecords() {
    const records = storage.getAll()
    // 按日期倒序排列
    records.sort((a, b) => (b.date || '').localeCompare(a.date || ''))

    // 计算里程间隔（基于日期正序）
    const ascRecords = [...records].reverse()  // 日期从早到晚
    let prevMileage = 0
    const intervalMap = {}
    for (let i = 0; i < ascRecords.length; i++) {
      const r = ascRecords[i]
      if (r.mileage > 0) {
        if (prevMileage > 0 && r.mileage > prevMileage) {
          intervalMap[r.id] = r.mileage - prevMileage
        }
        prevMileage = r.mileage
      }
    }
    // 将间隔挂到每条记录上
    records.forEach(r => {
      r._interval = intervalMap[r.id] || 0
    })

    const totalAmount = records.reduce((s, r) => s + Number(r.amount), 0).toFixed(0)
    // 总里程取最近一条
    const totalMileage = records.length ? (records[0].mileage || 0) : 0
    this.setData({ records, totalAmount, totalMileage })
  },
  async loadOilPrice() {
    const profile = storage.getUserProfile()
    const province = profile.region || ''
    if (!province) return

    const result = await oilPrice.fetchOilPrice(province)
    if (!result.success) return

    const grades = result.data.grades
    const oilGrades = []
    const gradeNames = { '89': '89#', '92': '92#', '95': '95#', '0': '0#柴油' }
    for (const [key, name] of Object.entries(gradeNames)) {
      if (grades[key] != null) {
        oilGrades.push({ grade: name, price: Number(grades[key]).toFixed(2) })
      }
    }

    // 计算下次调价日：最近调价日 + 14 天（约 10 个工作日）
    const priceDate = result.data.date
    // API 返回的日期为调价生效日零时，实际调价为前一日 24 时
    // 下次调价 = 实际调价日 + 14 天
    const lastDate = new Date(priceDate)
    lastDate.setDate(lastDate.getDate() - 1)  // 退回实际调价日
    const nextDate = new Date(lastDate.getTime() + 14 * 86400000)
    const nextAdjustDate = [
      nextDate.getFullYear(),
      String(nextDate.getMonth() + 1).padStart(2, '0'),
      String(nextDate.getDate()).padStart(2, '0')
    ].join('-')

    this.setData({ showOilCard: true, oilGrades, priceDate, nextAdjustDate })
  },
  onTapRecord(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: '/pages/add/add?id=' + id })
  },
  onDelete(e) {
    const id = e.currentTarget.dataset.id
    wx.showModal({
      title: '确认删除',
      content: '删除后不可恢复',
      confirmColor: '#e94560',
      success: res => {
        if (res.confirm) {
          storage.remove(id)
          this.loadRecords()
        }
      }
    })
  },
  onAdd() {
    wx.navigateTo({ url: '/pages/add/add' })
  },
  onShareAppMessage() {
    return {
      title: '加油记录 · 轻松掌握真实油耗',
      path: '/pages/index/index'
    }
  }
})
