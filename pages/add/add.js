const storage = require('../../utils/storage')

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
    litersPreview: '0.00'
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
      this.setData({ litersPreview: '0.00' })
    }
  },
  onSubmit() {
    const { date, fuelGrade, mileage, amount, price } = this.data.form
    if (!date) return wx.showToast({ title: '请选择日期', icon: 'none' })
    if (!amount || Number(amount) <= 0) return wx.showToast({ title: '请输入加油金额', icon: 'none' })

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
      storage.update(this.data.editId, data)
      wx.showToast({ title: '已更新', icon: 'success' })
    } else {
      storage.add(data)
      wx.showToast({ title: '已记录', icon: 'success' })
    }

    setTimeout(() => wx.navigateBack(), 800)
  },
  onCancel() {
    wx.navigateBack()
  }
})
