const storage = require('../../utils/storage')
const oilPrice = require('../../utils/oilPrice')

Page({
  data: {
    isEdit: false,
    editId: '',
    fuelGrades: ['92', '95', '98'],
    gradeIndex: 0,
    isFullTank: false,
    isLowFuelLight: false,
    form: {
      date: '',
      fuelGrade: '92',
      mileage: '',
      amount: '',
      price: ''
    },
    litersPreview: '--',
    submitting: false,
    priceDate: ''
  },
  onLoad(options) {
    const today = new Date()
    const dateStr = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, '0'),
      String(today.getDate()).padStart(2, '0')
    ].join('-')

    this.setData({ 'form.date': dateStr })

    const profile = storage.getUserProfile()
    if (profile.defaultFuelGrade) {
      const idx = this.data.fuelGrades.indexOf(profile.defaultFuelGrade)
      if (idx >= 0) {
        this.setData({
          gradeIndex: idx,
          'form.fuelGrade': profile.defaultFuelGrade
        })
      }
    }

    if (options.id) {
      const record = storage.getById(options.id)
      if (record) {
        const gradeIndex = this.data.fuelGrades.indexOf(record.fuelGrade)
        this.setData({
          isEdit: true,
          editId: record.id,
          gradeIndex: gradeIndex >= 0 ? gradeIndex : 0,
          isFullTank: record.isFullTank || false,
          isLowFuelLight: record.isLowFuelLight || false,
          form: {
            date: record.date || dateStr,
            fuelGrade: record.fuelGrade,
            mileage: record.mileage ? String(record.mileage) : '',
            amount: String(record.amount),
            price: record.price ? String(record.price) : ''
          }
        })
        wx.setNavigationBarTitle({ title: '编辑记录' })
        this.calcPreview()
      }
    }
  },
  async onFetchPrice() {
    const profile = storage.getUserProfile()
    const province = profile.region || ''

    if (!province) {
      wx.showModal({
        title: '未设置地区',
        content: '请先在「我的」页面设置用车地区。',
        showCancel: false
      })
      return
    }

    this.setData({ fetchingPrice: true })

    const result = await oilPrice.fetchOilPrice(province, this.data.form.date)
    this.setData({ fetchingPrice: false })

    if (!result.success) {
      wx.showToast({ title: result.error || '获取油价失败', icon: 'none', duration: 2000 })
      return
    }

    const grade = this.data.form.fuelGrade
    const { price, date } = oilPrice.extractPrice(result.data, grade)

    if (price === null || price <= 0) {
      wx.showToast({ title: '该地区暂无 ' + grade + '# 油价数据', icon: 'none' })
      return
    }

    this.setData({
      'form.price': String(price),
      priceDate: date
    })
    this.calcPreview()
    wx.showToast({ title: grade + '# ' + price + '元/L\n调价日 ' + date, icon: 'success', duration: 2500 })
  },
  onDateChange(e) {
    this.setData({ 'form.date': e.detail.value })
  },
  onGradeChange(e) {
    const idx = Number(e.detail.value)
    this.setData({
      gradeIndex: idx,
      'form.fuelGrade': this.data.fuelGrades[idx]
    })
  },
  onFieldInput(e) {
    const field = e.currentTarget.dataset.field
    this.setData({ ['form.' + field]: e.detail.value })
    this.calcPreview()
  },
  onToggleFullTank() {
    this.setData({ isFullTank: !this.data.isFullTank })
  },
  onToggleLowFuel() {
    this.setData({ isLowFuelLight: !this.data.isLowFuelLight })
  },
  calcPreview() {
    const { amount, price } = this.data.form
    if (amount && price && Number(price) > 0) {
      const liters = (Number(amount) / Number(price)).toFixed(2)
      this.setData({ litersPreview: liters })
    } else {
      this.setData({ litersPreview: '--', })
    }
  },
  async onSubmit() {
    if (this.data.submitting) { wx.showToast({ title: "点太快了，稍等一下", icon: "none" }); return }
    this.setData({ submitting: true })
    const { date, fuelGrade, mileage, amount, price } = this.data.form
    if (!date) { this.setData({ submitting: false }); return wx.showToast({ title: '请选择日期', icon: 'none' }) }
    if (!amount || Number(amount) <= 0) { this.setData({ submitting: false }); return wx.showToast({ title: '请输入加油金额', icon: 'none' }) }

    const data = {
      date,
      fuelGrade,
      mileage: mileage ? Number(mileage) : 0,
      amount: Number(amount),
      price: price ? Number(price) : 0,
      isFullTank: this.data.isFullTank,
      isLowFuelLight: this.data.isLowFuelLight
    }

    if (this.data.isEdit) {
      const result = await storage.update(this.data.editId, data)
      if (result && result.cloudError) {
        wx.showToast({ title: '本地已更新，云端失败: ' + result.cloudError, icon: 'none', duration: 3000 })
      } else {
        wx.showToast({ title: '已更新', icon: 'success' })
      }
    } else {
      const result = await storage.add(data)
      if (result && result.cloudError) {
        wx.showToast({ title: '本地已记录，云端失败: ' + result.cloudError, icon: 'none', duration: 3000 })
      } else {
        wx.showToast({ title: '已记录', icon: 'success' })
      }
    }

    setTimeout(() => wx.navigateBack(), 800)
  },
  onCancel() {
    wx.navigateBack()
  }
})
